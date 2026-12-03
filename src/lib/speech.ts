/**
 * Voice, with the browser's own Web Speech API: no library, no server, no cost.
 * - speak(): AURA reads text aloud (speechSynthesis, available almost everywhere).
 * - listen(): the visitor asks with the microphone (SpeechRecognition: Chrome,
 *   Edge, Safari). Every feature checks support first and hides itself if absent.
 */
import type { Lang } from './i18n';

const LOCALE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-US' };

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function voiceFor(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices();
  const wanted = LOCALE[lang].toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === wanted && /natural|online|google/i.test(v.name)) ??
    voices.find((v) => v.lang.toLowerCase() === wanted) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(lang))
  );
}

/** Speak text; onEnd runs when it finishes. Any previous speech is stopped first. */
export function speak(text: string, lang: Lang, onEnd?: () => void): void {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LOCALE[lang];
  const v = voiceFor(lang);
  if (v) u.voice = v;
  u.rate = 1;
  u.onend = () => onEnd?.();
  speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (canSpeak()) speechSynthesis.cancel();
}

type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
};

function Recognizer(): (new () => Recognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const canListen = () => typeof window !== 'undefined' && Recognizer() !== null;

/** Listen once. Returns a stop function. onText gets the final transcript. */
export function listen(lang: Lang, onText: (text: string) => void, onEnd: () => void): () => void {
  const R = Recognizer();
  if (!R) {
    onEnd();
    return () => undefined;
  }
  const rec = new R();
  rec.lang = LOCALE[lang];
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => {
    const text = e.results[0]?.[0]?.transcript ?? '';
    if (text) onText(text);
  };
  rec.onerror = () => onEnd();
  rec.onend = () => onEnd();
  rec.start();
  return () => rec.abort();
}
