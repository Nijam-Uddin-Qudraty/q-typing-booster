export const AVATARS: { emoji: string; from: string; to: string }[] = [
  { emoji: '🦊', from: '#f97316', to: '#e879f9' },
  { emoji: '🐼', from: '#64748b', to: '#22d3ee' },
  { emoji: '🐯', from: '#f59e0b', to: '#ef4444' },
  { emoji: '🦁', from: '#eab308', to: '#f97316' },
  { emoji: '🐸', from: '#22c55e', to: '#14b8a6' },
  { emoji: '🐵', from: '#a16207', to: '#f59e0b' },
  { emoji: '🐧', from: '#0ea5e9', to: '#6366f1' },
  { emoji: '🦉', from: '#8b5cf6', to: '#0ea5e9' },
  { emoji: '🐙', from: '#ec4899', to: '#8b5cf6' },
  { emoji: '🦄', from: '#e879f9', to: '#22d3ee' },
  { emoji: '🐳', from: '#0284c7', to: '#22d3ee' },
  { emoji: '🐢', from: '#16a34a', to: '#84cc16' },
  { emoji: '🐝', from: '#facc15', to: '#f97316' },
  { emoji: '🦋', from: '#06b6d4', to: '#a855f7' },
  { emoji: '🐨', from: '#94a3b8', to: '#64748b' },
  { emoji: '🐰', from: '#f472b6', to: '#fb7185' },
  { emoji: '🚀', from: '#6366f1', to: '#e879f9' },
  { emoji: '⚡', from: '#facc15', to: '#22d3ee' },
  { emoji: '🌟', from: '#f59e0b', to: '#e879f9' },
  { emoji: '🎸', from: '#ef4444', to: '#8b5cf6' },
  { emoji: '⚽', from: '#22c55e', to: '#0ea5e9' },
  { emoji: '🏏', from: '#84cc16', to: '#16a34a' },
  { emoji: '🎨', from: '#f43f5e', to: '#f59e0b' },
  { emoji: '🌈', from: '#22d3ee', to: '#a3e635' },
];

export function Avatar({ index, size = 56 }: { index: number; size?: number }) {
  const a = AVATARS[index % AVATARS.length] ?? AVATARS[0]!;
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full shadow-lg"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.52,
        background: `linear-gradient(135deg, ${a.from}, ${a.to})`,
      }}
    >
      {a.emoji}
    </span>
  );
}
