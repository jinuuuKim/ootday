import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'sm';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'glass-accent text-accent-ink active:brightness-97',
  secondary: 'glass text-ink active:bg-accent-soft',
  ghost: 'text-ink-muted active:bg-accent-soft/60',
  // 테두리를 ring(바깥 그림자)이 아니라 border로: 유리 버튼(1px border)과 나란히 놓을 때 크기가 똑같다
  danger: 'border border-danger/25 bg-danger/10 text-danger active:bg-danger/15',
};

const SIZE_CLASSES: Record<Size, string> = {
  md: 'h-12 px-5 text-base',
  sm: 'h-9 px-3.5 text-sm',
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
      className={`inline-flex items-center justify-center gap-2 rounded-2xl whitespace-nowrap font-semibold tracking-tight transition duration-200 active:scale-98 disabled:pointer-events-none disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${isFullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    />
  );
}
