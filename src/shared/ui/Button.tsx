import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'sm';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent active:opacity-80',
  secondary: 'bg-raised text-ink border border-line active:bg-surface',
  ghost: 'text-ink-muted active:bg-raised',
  danger: 'bg-danger/15 text-danger border border-danger/40 active:bg-danger/25',
};

const SIZE_CLASSES: Record<Size, string> = {
  md: 'h-11 px-4 text-base',
  sm: 'h-9 px-3 text-sm',
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  isFullWidth?: boolean;
};

export function Button({
  variant = 'secondary',
  size = 'md',
  isFullWidth = false,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${isFullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    />
  );
}
