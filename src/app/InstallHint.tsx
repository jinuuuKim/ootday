import { useState } from 'react';
import { dismissInstallHint, shouldShowInstallHint } from './pwa';

/**
 * iPhone Safari에서 홈 화면에 추가하지 않고 쓰면 안내한다.
 * iOS는 설치 버튼(beforeinstallprompt)이 없어서 공유 시트 위치를 직접 알려줘야 한다.
 */
export function InstallHint() {
  const [isVisible, setIsVisible] = useState(shouldShowInstallHint);
  if (!isVisible) return null;

  return (
    <div className="glass-tint relative space-y-1.5 rounded-3xl p-4 pr-11 text-sm">
      <p className="font-bold text-accent-ink">홈 화면에 추가해 주세요</p>
      <p className="text-ink-muted">
        Safari에서 그냥 쓰면 한동안 열지 않을 때 사진·기록이 지워질 수 있어요. 아래 공유 버튼
        <span aria-hidden className="mx-1 inline-block rounded border border-line px-1 text-xs">
          ⬆︎
        </span>
        → <b className="text-ink">홈 화면에 추가</b>를 누르면 앱처럼 쓰고 데이터도 지켜집니다.
      </p>
      <button
        type="button"
        aria-label="안내 닫기"
        onClick={() => {
          dismissInstallHint();
          setIsVisible(false);
        }}
        className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-ink-muted active:bg-accent-soft"
      >
        ×
      </button>
    </div>
  );
}
