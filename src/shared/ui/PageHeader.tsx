import type { ReactNode } from 'react';

type PageHeaderProps = {
  title: string;
  /** 제목 위 작은 안내 문구 (예: "내 옷장") */
  eyebrow?: string;
  onBack?: () => void;
  action?: ReactNode;
  /** 목록처럼 넓은 화면을 쓰는 페이지. 본문 너비(max-w-md / sm:max-w-3xl)와 맞춘다 */
  isWide?: boolean;
};

export function PageHeader({ title, eyebrow, onBack, action, isWide = false }: PageHeaderProps) {
  return (
    <header className="pt-safe sticky top-0 z-20 border-b border-line/60 bg-canvas/70 backdrop-blur-xl">
      <div
        className={`mx-auto flex h-16 max-w-md items-center gap-2 px-3 ${isWide ? 'sm:max-w-3xl' : ''}`}
      >
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="뒤로"
            className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-ink-muted active:scale-95"
          >
            ‹
          </button>
        )}
        <div className="min-w-0 flex-1 px-1">
          {eyebrow && <p className="text-gradient text-xs font-bold tracking-wide">{eyebrow}</p>}
          <h1 className="truncate text-xl font-bold tracking-tight">{title}</h1>
        </div>
        {action}
      </div>
    </header>
  );
}
