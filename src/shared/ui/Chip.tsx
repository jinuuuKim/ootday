import type { ReactNode } from 'react';

type ChipProps = {
  isSelected: boolean;
  onClick: () => void;
  children: ReactNode;
};

export function Chip({ isSelected, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm transition ${
        isSelected
          ? 'border-accent bg-accent/15 text-ink'
          : 'border-line bg-surface text-ink-muted active:bg-raised'
      }`}
    >
      {children}
    </button>
  );
}
