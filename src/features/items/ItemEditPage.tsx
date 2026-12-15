import { useState } from 'react';
import { goBack, navigate } from '@/app/router';
import { blobStore } from '@/data/blobs';
import { blobToCanvas, encodeCutout, makeThumbnail } from '@/shared/lib/image';
import type { Item } from '@/shared/types/item';
import { Button } from '@/shared/ui/Button';
import { PageHeader } from '@/shared/ui/PageHeader';
import { CutoutWorkbench } from './cutout/CutoutWorkbench';
import { useCutoutJob, type CutoutMethod } from './cutout/useCutoutJob';
import { ItemForm } from './ItemForm';
import type { CutoutChange, ItemFields } from './itemService';
import { useItemStore } from './itemStore';
import { ItemThumbnail } from './ItemThumbnail';
import { useItem } from './useItem';

type LoadedImages = { original: HTMLCanvasElement; originalBlob: Blob };
type CutoutDraft = {
  canvas: HTMLCanvasElement | null;
  method: CutoutMethod | 'manual' | 'stored' | null;
};

function toFields(item: Item): ItemFields {
  const { id, createdAt, updatedAt, imageOriginal, imageCutout, thumbnail, ...fields } = item;
  return fields;
}

function ItemEditor({ item }: { item: Item }) {
  const editItem = useItemStore((state) => state.edit);
  const cutoutControls = useCutoutJob();
  const [images, setImages] = useState<LoadedImages>();
  /** undefined = 누끼를 건드리지 않음 */
  const [draft, setDraft] = useState<CutoutDraft>();
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [loadError, setLoadError] = useState<string>();

  const handleOpenImage = async () => {
    setIsImageOpen(true);
    if (images) return;
    try {
      const originalBlob = await blobStore.get(item.imageOriginal);
      if (!originalBlob) throw new Error('원본 사진 파일이 없습니다.');
      const original = await blobToCanvas(originalBlob);
      const cutoutBlob = item.imageCutout ? await blobStore.get(item.imageCutout) : undefined;
      // 누끼는 원본과 같은 크기로 저장돼 있지만, 혹시 다르면 원본 크기에 맞춰 정렬한다
      const cutout = cutoutBlob
        ? await blobToCanvas(cutoutBlob, { width: original.width, height: original.height })
        : null;
      setImages({ original, originalBlob });
      setDraft((current) => current ?? { canvas: cutout, method: cutout ? 'stored' : null });
    } catch (error) {
      setLoadError(`사진을 불러오지 못했습니다. (${String(error)})`);
    }
  };

  const handleSubmit = async (fields: ItemFields) => {
    let cutoutChange: CutoutChange | undefined;
    if (images && draft && draft.method !== 'stored') {
      const [cutout, thumbnail] = await Promise.all([
        draft.canvas ? encodeCutout(draft.canvas) : Promise.resolve(null),
        makeThumbnail(images.original, draft.canvas),
      ]);
      cutoutChange = { cutout, thumbnail };
    }
    await editItem(item, fields, cutoutChange);
    navigate({ name: 'itemDetail', id: item.id }, { replace: true });
  };

  const isCutoutChanged = draft !== undefined && draft.method !== 'stored';

  return (
    <div className="mx-auto max-w-md space-y-4 p-4 pb-8">
      {!isImageOpen ? (
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface/60 p-3">
          <div className="bg-checker h-20 w-20 shrink-0 overflow-hidden rounded-xl">
            <ItemThumbnail imageKey={item.thumbnail} alt={item.name} />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm text-ink-muted">
              {isCutoutChanged
                ? '누끼를 바꿨어요. 저장하면 반영됩니다.'
                : '누끼를 다시 보정할 수 있어요.'}
            </p>
            <Button size="sm" onClick={() => void handleOpenImage()}>
              누끼 수정
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {loadError && <p className="text-sm text-danger">{loadError}</p>}
          {images && draft ? (
            <CutoutWorkbench
              original={images.original}
              originalBlob={images.originalBlob}
              cutout={draft.canvas}
              method={draft.method}
              controls={cutoutControls}
              onCutoutChange={(canvas, method) => setDraft({ canvas, method })}
            />
          ) : (
            !loadError && (
              <p className="p-4 text-center text-sm text-ink-muted">사진 불러오는 중…</p>
            )
          )}
          <Button
            isFullWidth
            disabled={cutoutControls.isRunning}
            onClick={() => setIsImageOpen(false)}
          >
            누끼 수정 닫기
          </Button>
        </div>
      )}

      <ItemForm initialFields={toFields(item)} submitLabel="저장" onSubmit={handleSubmit} />
    </div>
  );
}

export function ItemEditPage({ id }: { id: string }) {
  const { item, isLoading } = useItem(id);
  return (
    <div>
      <PageHeader title="옷 정보 수정" onBack={() => goBack({ name: 'itemDetail', id })} />
      {item ? (
        <ItemEditor key={item.id} item={item} />
      ) : (
        <p className="p-8 text-center text-sm text-ink-muted">
          {isLoading ? '불러오는 중…' : '옷을 찾을 수 없습니다.'}
        </p>
      )}
    </div>
  );
}
