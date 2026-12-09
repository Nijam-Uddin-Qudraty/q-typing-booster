import { motion } from 'motion/react';

const MAX_LINE = 40;

/** Splits text into lines of at most 40 characters, breaking after spaces. */
export function splitLines(text: string): { start: number; end: number }[] {
  const lines: { start: number; end: number }[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + MAX_LINE);
    if (end < text.length) {
      const lastSpace = text.lastIndexOf(' ', end - 1);
      if (lastSpace > start) end = lastSpace + 1;
    }
    lines.push({ start, end });
    start = end;
  }
  return lines;
}

interface Props {
  text: string;
  index: number;
  shake: number; // changes on every wrong key
  showSpaceDots: boolean;
  reduceMotion: boolean;
}

export function TextLine({ text, index, shake, showSpaceDots, reduceMotion }: Props) {
  const lines = splitLines(text);
  const current = Math.max(0, lines.findIndex((l) => index >= l.start && index < l.end));
  const visible = lines.slice(current, current + 2);
  return (
    <div
      // 40 monospace characters must always fit, even at 200% text size.
      className="max-w-full font-mono leading-relaxed"
      style={{ fontSize: 'min(2.3rem, calc((100vw - 5rem) / 25))' }}
      data-testid="lesson-text"
      data-text={text}
      data-index={index}
      aria-live="off"
    >
      {visible.map((line, li) => (
        <div key={line.start} className={`whitespace-pre ${li > 0 ? 'opacity-60' : ''}`}>
          {[...text.slice(line.start, line.end)].map((ch, j) => {
            const i = line.start + j;
            const typed = i < index;
            const isCurrent = i === index;
            const shown = ch === ' ' ? (showSpaceDots ? '·' : ' ') : ch;
            if (isCurrent) {
              return (
                <motion.span
                  key={`${i}-${shake}`}
                  initial={shake && !reduceMotion ? { x: 0 } : false}
                  animate={shake && !reduceMotion ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
                  transition={{ duration: 0.3 }}
                  className={`relative inline-block rounded-md border-b-4 border-accent bg-accent/20 px-[1px] ${
                    shake && reduceMotion ? 'bg-error/40' : ''
                  } ${ch === ' ' ? 'text-muted' : ''}`}
                >
                  {shown}
                </motion.span>
              );
            }
            return (
              <span
                key={i}
                className={typed ? 'text-muted opacity-50' : ch === ' ' ? 'text-muted/60' : 'text-text'}
              >
                {shown}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
