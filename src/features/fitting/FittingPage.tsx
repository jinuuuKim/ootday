import { useEffect, useRef } from 'react';
import { goBack } from '@/app/router';
import { useOutfitItems } from '@/features/lookbook/useOutfitItems';
import { useOutfitStore } from '@/features/lookbook/outfitStore';
import { formatDayLong } from '@/shared/lib/date';
import { Button } from '@/shared/ui/Button';
import { PageHeader } from '@/shared/ui/PageHeader';
import { meshKindOf } from './garmentMesh';
import { MannequinScene, type MannequinSceneHandle } from './MannequinScene';

/**
 * 그날 코디를 마네킹에 입혀 보는 화면 (M3, 3A).
 * three.js가 크므로 App에서 lazy로 불러온다 — 이 화면을 열 때만 받는다.
 */
export function FittingPage({ date }: { date: string }) {
  const outfit = useOutfitStore((state) => state.byDate[date]);
  const outfitStatus = useOutfitStore((state) => state.status);
  const loadOutfits = useOutfitStore((state) => state.load);

  // 새로고침으로 바로 들어온 경우에도 기록을 읽는다
  useEffect(() => {
    if (outfitStatus === 'idle') void loadOutfits();
  }, [outfitStatus, loadOutfits]);

  const items = useOutfitItems(outfit?.itemIds);
  const scene = useRef<MannequinSceneHandle>(null);
  const withoutCutout = items.filter((item) => !item.imageCutout);
  const hasPlane = items.some((item) => item.imageCutout && !meshKindOf(item));

  return (
    <div className="flex h-dvh flex-col">
      <PageHeader
        eyebrow="마네킹"
        title={formatDayLong(date)}
        onBack={() => goBack({ name: 'lookbook', day: date })}
        action={
          <Button size="sm" onClick={() => scene.current?.resetView()}>
            정면
          </Button>
        }
      />
      <div className="relative min-h-0 flex-1 touch-none">
        <MannequinScene ref={scene} items={items} />
      </div>
      <p className="px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs text-ink-subtle">
        {withoutCutout.length > 0
          ? `누끼 없는 옷 ${withoutCutout.length}벌은 마네킹에 올리지 않았어요.`
          : hasPlane
            ? '한 손가락으로 돌리고, 두 손가락으로 확대해요. 일부 옷은 아직 정면 사진만 보여요.'
            : '한 손가락으로 돌리고, 두 손가락으로 확대해요.'}
      </p>
    </div>
  );
}
