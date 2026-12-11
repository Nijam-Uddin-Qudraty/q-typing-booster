import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:brightness-110 glow',
  secondary: 'bg-surface2 text-text border border-border hover:border-accent',
  ghost: 'bg-transparent text-text hover:bg-surface2',
  danger: 'bg-error text-white hover:brightness-110',
};

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({
  className = '',
  children,
  ...rest
}: { className?: string; children: ReactNode } & Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children'>) {
  return (
    <div className={`rounded-2xl border border-border bg-surface/90 p-5 backdrop-blur ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function Page({
  title,
  back,
  children,
  right,
  wide,
}: {
  title?: string;
  back?: string;
  children: ReactNode;
  right?: ReactNode;
  wide?: boolean;
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <div className={`mx-auto w-full px-4 py-6 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
      {(title || back) && (
        <header className="glass-bar mb-6 flex items-center gap-3">
          {back && (
            <Button variant="ghost" onClick={() => navigate(back)} aria-label={t('common.back')}>
              ← <span className="hidden sm:inline">{t('common.back')}</span>
            </Button>
          )}
          {title && <h1 className="flex-1 text-2xl font-bold">{title}</h1>}
          {right}
        </header>
      )}
      {children}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <Card className="w-full max-w-md">
        <h2 className="mb-4 text-xl font-bold">{title}</h2>
        {children}
      </Card>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
            value === o.value
              ? 'border-accent bg-accent/15 text-text'
              : 'border-border bg-surface2 text-muted hover:text-text'
          }`}
        >
          {value === o.value ? '✓ ' : ''}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full border transition ${
          checked ? 'border-accent bg-accent' : 'border-border bg-surface2'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5.5 w-5.5 rounded-full bg-white shadow transition-all ${
            checked ? 'left-[calc(100%-1.5rem)]' : 'left-0.5'
          }`}
        />
      </button>
    </label>
  );
}

export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div
      className={`h-2.5 overflow-hidden rounded-full bg-surface2 ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-accent to-accent2 transition-all duration-300"
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }}
      />
    </div>
  );
}

export function KeyCap({ children, small }: { children: ReactNode; small?: boolean }) {
  return (
    <kbd
      className={`inline-flex items-center justify-center rounded-lg border border-border border-b-4 bg-surface2 font-mono font-bold ${
        small ? 'min-w-7 px-1.5 py-0.5 text-sm' : 'min-w-10 px-2 py-1 text-lg'
      }`}
    >
      {children}
    </kbd>
  );
}
