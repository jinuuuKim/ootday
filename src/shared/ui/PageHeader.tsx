import type { ReactNode } from 'react';

type PageHeaderProps = {
  title: string;
  onBack?: () => void;
  action?: ReactNode;
};

export function PageHeader({ title, onBack, action }: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-canvas/90 px-2 backdrop-blur">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="뒤로"
          className="flex h-10 w-10 items-center justify-center rounded-full text-xl text-ink-muted active:bg-raised"
        >
          ‹
        </button>
      ) : (
        <span className="w-2" />
      )}
      <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>
      {action}
    </header>
  );
}
