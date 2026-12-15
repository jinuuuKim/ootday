import type { ReactNode } from 'react';

type ChipProps = {
  isSelected: boolean;
  onClick: () => void;
  children: ReactNode;
  /** sm: 세부 종류처럼 한 단계 아래 선택지 */
  size?: 'md' | 'sm';
};

export function Chip({ isSelected, onClick, children, size = 'md' }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium ${size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-sm'} transition duration-200 ${
        isSelected
          ? 'glass-tint text-accent-ink'
          : 'border border-line bg-surface/70 text-ink-muted active:bg-accent-soft'
      }`}
    >
      {children}
    </button>
  );
}
