/**
 * Slowly scrolls a horizontal list on its own, like a museum frieze.
 * It pauses while the visitor hovers, focuses, touches or scrolls it (and for a
 * few seconds after), waits a moment at the end then glides back to the start,
 * runs only while the list is on screen, and never runs with reduced motion.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { prefersReducedMotion } from './settings';
import { trackedListener, trackedObserver, trackedTimeout } from '../performance/resourceTracker';

const SPEED = 45; // px per second
const RESUME_MS = 3500; // after a manual interaction
const END_PAUSE_MS = 1800;

export function useAutoScroll(ref: RefObject<HTMLElement | null>, ready: boolean) {
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const playingRef = useRef(playing);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !ready || prefersReducedMotion()) return;

    let raf = 0;
    let last = 0;
    let pos = el.scrollLeft;
    let visible = false;
    let hold = false; // hovered or focused
    let holdUntil = 0; // after touch, wheel or drag
    let selfScroll = false;
    const cleanups: (() => void)[] = [];

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      if (!playingRef.current || !visible || hold || now < holdUntil) {
        pos = el.scrollLeft;
        return;
      }
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      if (pos >= max - 1) {
        holdUntil = now + END_PAUSE_MS * 2;
        cleanups.push(
          trackedTimeout(
            () => {
              selfScroll = true;
              el.scrollTo({ left: 0, behavior: 'smooth' });
              pos = 0;
            },
            END_PAUSE_MS,
            'home.timeline',
          ),
        );
        return;
      }
      pos = Math.min(max, pos + (SPEED * dt) / 1000);
      selfScroll = true;
      el.scrollLeft = pos;
    };

    const pause = () => {
      holdUntil = performance.now() + RESUME_MS;
    };
    const OWNER = 'home.timeline';
    const passive = { passive: true };
    const enter = () => {
      hold = true;
    };
    const leave = () => {
      hold = false;
      pause();
    };
    cleanups.push(
      trackedListener(el, 'pointerenter', enter, OWNER),
      trackedListener(el, 'pointerleave', leave, OWNER),
      trackedListener(el, 'focusin', enter, OWNER),
      trackedListener(el, 'focusout', leave, OWNER),
      trackedListener(el, 'touchstart', pause, OWNER, passive),
      trackedListener(el, 'wheel', pause, OWNER, passive),
      trackedListener(
        el,
        'scroll',
        () => {
          if (selfScroll) selfScroll = false;
          else pause(); // the visitor scrolled (scrollbar, keyboard, trackpad)
        },
        OWNER,
        passive,
      ),
    );

    const [io, stopIo] = trackedObserver(
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        last = 0;
      }),
      'home.timeline',
    );
    io.observe(el);
    cleanups.push(stopIo);

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      cleanups.forEach((c) => c());
    };
  }, [ref, ready]);

  return { playing, toggle: () => setPlaying((p) => !p), available: !prefersReducedMotion() };
}
