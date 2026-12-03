/**
 * AURA's local "brain": small intent rules on top of keyword retrieval, so the
 * guide feels conversational without any AI service. It understands greetings,
 * thanks, help, "surprise me", years ("what happened in 2040?"), rooms ("tell me
 * about the oceans") and follow-ups ("how does it work?") about the last exhibit.
 */
import type { KbEntry, L10n, RoomIndex } from './data';
import type { Lang } from './i18n';
import { normalize, search, tokens } from './search';

export type Source = { room: string; id: string; title: string };
export type Reply = { text: string; sources?: Source[]; topic?: string };

const has = (q: string, re: RegExp) => re.test(normalize(q));
const src = (e: KbEntry, lang: Lang): Source => ({ room: e.room, id: e.id, title: e.title[lang] });
const firstSentence = (s: string) => s.split(/(?<=[.!?])\s/)[0];
const L = (v: L10n, lang: Lang) => v[lang];

const GREETING = /^\s*(bonjour|bonsoir|salut|coucou|hello|hi|hey|salam|yo)\b/;
const THANKS = /\b(merci|thanks|thank you|super|genial|cool|bravo)\b/;
const HELP = /\b(aide|help|que (peux|sais)[- ]?tu|what can you|comment ca marche ici|qui es[- ]?tu|who are you)\b/;
const RANDOM = /\b(surprends|surprise|hasard|random|au pif|n importe|quelque chose)\b/;
const FOLLOW = /\b(ca|cela|il|elle|celle|celui|lui|comment|pourquoi|plus|encore|detail|details|explique|it|that|this|how|why|more|explain)\b/;

export function think(kb: KbEntry[], rooms: RoomIndex[], q: string, lang: Lang, lastTopic: string | undefined): Reply {
  const fr = lang === 'fr';

  if (has(q, GREETING) && tokens(q).length <= 2)
    return {
      text: fr
        ? `Bonjour ! Je connais les ${kb.length} inventions du musée. Demandez-moi une année, une salle, une invention… ou dites « surprends-moi ».`
        : `Hello! I know all ${kb.length} inventions in the museum. Ask me about a year, a room, an invention… or say “surprise me”.`,
    };

  if (has(q, THANKS) && tokens(q).length <= 3)
    return { text: fr ? 'Avec plaisir ! Une autre curiosité sur 2046 ?' : 'My pleasure! Anything else you are curious about in 2046?' };

  if (has(q, HELP))
    return {
      text: fr
        ? 'Je suis AURA, la guide du musée. Je peux vous parler d’une invention (« le vaccin universel »), d’une salle (« les océans »), d’une année (« 2040 »), ou vous surprendre. Vous pouvez aussi me parler au micro 🎤.'
        : 'I am AURA, the museum guide. I can tell you about an invention (“the universal vaccine”), a room (“the oceans”), a year (“2040”), or surprise you. You can also talk to me with the microphone 🎤.',
    };

  if (has(q, RANDOM)) {
    const e = kb[Math.floor(Math.random() * kb.length)];
    return {
      text: (fr ? `Surprise ! En ${e.year}, ${L(e.title, lang)} : ` : `Surprise! In ${e.year}, ${L(e.title, lang)}: `) + e.text[lang],
      sources: [src(e, lang)],
      topic: e.id,
    };
  }

  const year = /\b(20[2-5]\d)\b/.exec(q)?.[1];
  if (year) {
    const y = Number(year);
    const same = kb.filter((e) => e.year === y);
    if (same.length) {
      const list = same.map((e) => `${L(e.title, lang)} (${L(e.roomTitle, lang)})`).join(fr ? ' et ' : ' and ');
      return {
        text: fr ? `En ${y}, le musée retient : ${list}. ${firstSentence(same[0].text[lang])}` : `In ${y}, the museum remembers: ${list}. ${firstSentence(same[0].text[lang])}`,
        sources: same.map((e) => src(e, lang)),
        topic: same[0].id,
      };
    }
    const near = [...kb].sort((a, b) => Math.abs(a.year - y) - Math.abs(b.year - y))[0];
    return {
      text: fr
        ? `Aucune invention n’est datée de ${y}. La plus proche : ${L(near.title, lang)}, en ${near.year}. ${firstSentence(near.text[lang])}`
        : `No invention is dated ${y}. The closest one: ${L(near.title, lang)}, in ${near.year}. ${firstSentence(near.text[lang])}`,
      sources: [src(near, lang)],
      topic: near.id,
    };
  }

  const hits = search(kb, q, lang, 3);

  // A room named without a specific invention: present the whole room.
  const qt = new Set(tokens(q).map((w) => w.slice(0, 5)));
  const room = rooms.find((r) => tokens(`${r.title.fr} ${r.title.en} ${r.id}`).some((w) => qt.has(w.slice(0, 5))));
  const titleHit = hits.length > 0 && hits[0].score >= 3 && !(room && hits[0].entry.room === room.id && hits[0].score <= 3);
  if (room && !titleHit) {
    const items = kb.filter((e) => e.room === room.id);
    const list = items.map((e) => `${L(e.title, lang)} (${e.year})`).join(', ');
    return {
      text: fr
        ? `Salle « ${L(room.title, lang)} » — ${L(room.tagline, lang)} On y découvre : ${list}. Laquelle vous intrigue ?`
        : `The “${L(room.title, lang)}” room — ${L(room.tagline, lang)} Inside: ${list}. Which one intrigues you?`,
      sources: items.map((e) => src(e, lang)),
    };
  }

  // A follow-up about the last exhibit ("how does it work?", "why?").
  const last = lastTopic ? kb.find((e) => e.id === lastTopic) : undefined;
  if (last && has(q, FOLLOW) && tokens(q).length <= 4 && (!hits.length || (hits[0].entry.id !== last.id && hits[0].score < 3))) {
    const siblings = kb.filter((e) => e.room === last.room && e.id !== last.id).slice(0, 2);
    const body = last.text[lang].slice(firstSentence(last.text[lang]).length).trim() || last.text[lang];
    return {
      text:
        (fr ? `Pour aller plus loin sur « ${L(last.title, lang)} » : ${body} ` : `More about “${L(last.title, lang)}”: ${body} `) +
        (siblings.length
          ? fr
            ? `Dans la même salle, voyez aussi ${siblings.map((e) => L(e.title, lang)).join(' et ')}.`
            : `In the same room, see also ${siblings.map((e) => L(e.title, lang)).join(' and ')}.`
          : ''),
      sources: [last, ...siblings].map((e) => src(e, lang)),
      topic: last.id,
    };
  }

  if (!hits.length)
    return {
      text: fr
        ? 'Je n’ai rien trouvé à ce sujet dans le musée. Essayez une salle (énergie, santé, océans, villes, espace, esprit, robots, agriculture), une année comme 2040, ou dites « surprends-moi ».'
        : 'I found nothing about that in the museum. Try a room (energy, health, oceans, cities, space, mind, robots, farming), a year such as 2040, or say “surprise me”.',
    };

  const [best, ...rest] = hits;
  const e = best.entry;
  const related = rest.filter((h) => h.score >= best.score / 2);
  return {
    text: (fr ? `${L(e.title, lang)} (${e.year}, salle « ${L(e.roomTitle, lang)} ») : ` : `${L(e.title, lang)} (${e.year}, “${L(e.roomTitle, lang)}” room): `) + e.text[lang],
    sources: [best, ...related].map((h) => src(h.entry, lang)),
    topic: e.id,
  };
}
