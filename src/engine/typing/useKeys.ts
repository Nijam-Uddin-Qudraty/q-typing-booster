import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ShiftState } from './TypingSession';

/**
 * Listens to the physical keyboard for the whole window.
 * Keeps the set of pressed keys (by `event.code`) so the on-screen keyboard can mirror it,
 * and so the code can tell Left Shift from Right Shift.
 */
export function useKeys(handlers: {
  onDown: (e: KeyboardEvent) => void;
  onUp?: (e: KeyboardEvent) => void;
  onBlur?: () => void;
}) {
  const ref = useRef(handlers);
  useLayoutEffect(() => {
    ref.current = handlers;
  });
  const pressedRef = useRef(new Set<string>());
  const [pressed, setPressed] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    const sync = () => setPressed(new Set(pressedRef.current));
    const down = (e: KeyboardEvent) => {
      if (!e.repeat && !pressedRef.current.has(e.code)) {
        pressedRef.current.add(e.code);
        sync();
      }
      ref.current.onDown(e);
    };
    const up = (e: KeyboardEvent) => {
      if (pressedRef.current.delete(e.code)) sync();
      ref.current.onUp?.(e);
    };
    const blur = () => {
      pressedRef.current.clear();
      sync();
      ref.current.onBlur?.();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const shift = (): ShiftState => ({
    left: pressedRef.current.has('ShiftLeft'),
    right: pressedRef.current.has('ShiftRight'),
  });

  return { pressed, shift };
}
