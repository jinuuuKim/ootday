import { useState, type ReactNode } from 'react';
import { goBack, navigate } from '@/app/router';
import { findPaletteColor } from '@/shared/lib/color';
import type { Item, Measurements } from '@/shared/types/item';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { PageHeader } from '@/shared/ui/PageHeader';
import {
  CATEGORY_OPTIONS,
  FIT_OPTIONS,
  labelOf,
  MEASUREMENT_KEYS,
  MEASUREMENT_LABELS,
  STATUS_OPTIONS,
  STORAGE_OPTIONS,
  WARMTH_OPTIONS,
} from './itemLabels';
import { useItemStore } from './itemStore';
import { ItemThumbnail } from './ItemThumbnail';
import { useItem } from './useItem';

function Row({ label, children }: { label: string; children: ReactNode }) {
  if (children === undefined || children === null || children === '') return null;
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 text-sm last:border-b-0">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

function ColorValue({ id }: { id: string | undefined }) {
  const color = findPaletteColor(id);
  if (!color) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="h-3 w-3 rounded-full border border-line"
        style={{ backgroundColor: color.hex }}
      />
      {color.label}
    </span>
  );
}

function measurementText(measurements: Measurements | undefined): string {
  if (!measurements) return '';
  return MEASUREMENT_KEYS.filter((key) => measurements[key] !== undefined)
    .map((key) => `${MEASUREMENT_LABELS[key]} ${String(measurements[key])}`)
    .join(' · ');
}

function ItemDetail({ item }: { item: Item }) {
  const removeItem = useItemStore((state) => state.remove);
  const [isCutoutView, setIsCutoutView] = useState(Boolean(item.imageCutout));
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const handleDelete = async () => {
    setIsConfirmOpen(false);
    try {
      await removeItem(item);
      navigate({ name: 'items' }, { replace: true });
    } catch (error) {
      setErrorMessage(`삭제하지 못했습니다. 다시 시도하세요. (${String(error)})`);
    }
  };

  const imageKey = isCutoutView && item.imageCutout ? item.imageCutout : item.imageOriginal;

  return (
    <div className="mx-auto max-w-md space-y-4 p-4 pb-8">
      <div
        className={`aspect-square overflow-hidden rounded-2xl border border-line ${isCutoutView ? 'bg-checker' : 'bg-surface'}`}
      >
        <ItemThumbnail imageKey={imageKey} alt={item.name} />
      </div>
      {item.imageCutout && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
          {[
            { label: '누끼', value: true },
            { label: '원본', value: false },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => setIsCutoutView(option.value)}
              className={`h-9 rounded-lg text-sm ${isCutoutView === option.value ? 'bg-raised font-medium' : 'text-ink-muted'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      <dl className="rounded-2xl border border-line bg-surface/60 px-4">
        <Row label="카테고리">
          {labelOf(CATEGORY_OPTIONS, item.category)}
          {item.subcategory ? ` · ${item.subcategory}` : ''}
        </Row>
        <Row label="브랜드">{item.brand}</Row>
        <Row label="주 색상">
          <ColorValue id={item.colorPrimary} />
        </Row>
        {item.colorSecondary && (
          <Row label="보조 색상">
            <ColorValue id={item.colorSecondary} />
          </Row>
        )}
        <Row label="핏">{labelOf(FIT_OPTIONS, item.fitTag)}</Row>
        <Row label="보온도">{`${item.warmth} · ${labelOf(WARMTH_OPTIONS, item.warmth)}`}</Row>
        <Row label="실측">{measurementText(item.measurements)}</Row>
        <Row label="가격">
          {item.price !== undefined ? `${item.price.toLocaleString('ko-KR')}원` : ''}
        </Row>
        <Row label="구매일">{item.purchaseDate}</Row>
        <Row label="구매처">{item.purchaseFrom}</Row>
        <Row label="상품 링크">
          {item.sourceUrl && (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-accent underline"
            >
              열기
            </a>
          )}
        </Row>
        <Row label="상태">
          {`${labelOf(STATUS_OPTIONS, item.status)} · ${labelOf(STORAGE_OPTIONS, item.storage)}`}
        </Row>
      </dl>

      {errorMessage && <p className="text-sm text-danger">{errorMessage}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => navigate({ name: 'itemEdit', id: item.id })}>수정</Button>
        <Button variant="danger" onClick={() => setIsConfirmOpen(true)}>
          삭제
        </Button>
      </div>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="이 옷을 삭제할까요?"
        message="사진과 정보가 모두 지워지고 되돌릴 수 없습니다."
        confirmLabel="삭제"
        isDestructive
        onCancel={() => setIsConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

export function ItemDetailPage({ id }: { id: string }) {
  const { item, isLoading } = useItem(id);
  return (
    <div>
      <PageHeader title={item?.name ?? '옷 정보'} onBack={() => goBack({ name: 'items' })} />
      {item ? (
        <ItemDetail key={item.id} item={item} />
      ) : (
        <p className="p-8 text-center text-sm text-ink-muted">
          {isLoading ? '불러오는 중…' : '옷을 찾을 수 없습니다. 삭제됐을 수 있어요.'}
        </p>
      )}
    </div>
  );
}
