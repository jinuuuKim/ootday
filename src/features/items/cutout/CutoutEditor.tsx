import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createCanvas, getContext2d } from '@/shared/lib/image';
import { Button } from '@/shared/ui/Button';

type BrushMode = 'erase' | 'restore';

type CutoutEditorProps = {
  original: HTMLCanvasElement;
  /** 시작 마스크. 없으면 전부 보이는 상태에서 시작한다 */
  initialCutout: HTMLCanvasElement | null;
  onApply: (cutout: HTMLCanvasElement) => void;
  onCancel: () => void;
};

/** 되돌리기 스냅샷은 알파 채널만 저장한다 (1600px 기준 1장 약 2.5MB) */
const MAX_UNDO = 8;
/** 지워진 부분을 흐리게 보여줘서 어디를 복구할지 알 수 있게 한다 */
const GHOST_ALPHA = 0.18;

function createMask(original: HTMLCanvasElement, cutout: HTMLCanvasElement | null) {
  const mask = createCanvas(original.width, original.height);
  const ctx = getContext2d(mask, { willReadFrequently: true });
  if (cutout) {
    ctx.drawImage(cutout, 0, 0, mask.width, mask.height);
  } else {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, mask.width, mask.height);
  }
  return mask;
}

/** 원본 위에 마스크(알파)를 씌운 결과. 미리보기와 최종 결과가 같은 함수로 만들어진다 */
function composite(
  target: HTMLCanvasElement,
  original: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  showGhost: boolean,
) {
  const ctx = getContext2d(target);
  ctx.save();
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(original, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0);
  if (showGhost) {
    ctx.globalCompositeOperation = 'destination-over';
    ctx.globalAlpha = GHOST_ALPHA;
    ctx.drawImage(original, 0, 0);
  }
  ctx.restore();
}

/**
 * 누끼 수동 보정 브러시. 자동 누끼는 100%가 불가능하므로 필수 (M1).
 * 지우개: 마스크를 지운다. 복구: 원본을 다시 드러낸다.
 */
export function CutoutEditor({ original, initialCutout, onApply, onCancel }: CutoutEditorProps) {
  const [mask] = useState(() => createMask(original, initialCutout));
  const [mode, setMode] = useState<BrushMode>('erase');
  const [brushSize, setBrushSize] = useState(28);
  const [undoCount, setUndoCount] = useState(0);

  const displayRef = useRef<HTMLCanvasElement>(null);
  const undoStack = useRef<Uint8ClampedArray[]>([]);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const frameRequest = useRef<number | null>(null);

  useEffect(() => {
    const display = displayRef.current;
    if (display) composite(display, original, mask, true);
  }, [original, mask]);

  useEffect(
    () => () => {
      if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current);
    },
    [],
  );

  const scheduleRedraw = () => {
    if (frameRequest.current !== null) return;
    frameRequest.current = requestAnimationFrame(() => {
      frameRequest.current = null;
      const display = displayRef.current;
      if (display) composite(display, original, mask, true);
    });
  };

  const toImagePoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = mask.width / rect.width;
    return {
      x: (event.clientX - rect.left) * scale,
      y: (event.clientY - rect.top) * scale,
      scale,
    };
  };

  const paint = (from: { x: number; y: number }, to: { x: number; y: number }, scale: number) => {
    const ctx = getContext2d(mask);
    ctx.save();
    ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = '#000';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize * scale;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
    scheduleRedraw();
  };

  const pushUndo = () => {
    const pixels = getContext2d(mask, { willReadFrequently: true }).getImageData(
      0,
      0,
      mask.width,
      mask.height,
    ).data;
    const alpha = new Uint8ClampedArray(mask.width * mask.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3] ?? 0;
    undoStack.current.push(alpha);
    if (undoStack.current.length > MAX_UNDO) undoStack.current.shift();
    setUndoCount(undoStack.current.length);
  };

  const handleUndo = () => {
    const alpha = undoStack.current.pop();
    setUndoCount(undoStack.current.length);
    if (!alpha) return;
    const image = new ImageData(mask.width, mask.height);
    for (let i = 0; i < alpha.length; i++) image.data[i * 4 + 3] = alpha[i] ?? 0;
    getContext2d(mask).putImageData(image, 0, 0);
    scheduleRedraw();
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pushUndo();
    const point = toImagePoint(event);
    lastPoint.current = point;
    paint(point, point, point.scale);
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!event.isPrimary || !lastPoint.current) return;
    const point = toImagePoint(event);
    paint(lastPoint.current, point, point.scale);
    lastPoint.current = point;
  };

  const handlePointerEnd = () => {
    lastPoint.current = null;
  };

  const handleApply = () => {
    const result = createCanvas(original.width, original.height);
    composite(result, original, mask, false);
    onApply(result);
  };

  return (
    <div className="pt-safe fixed inset-0 z-40 flex flex-col bg-canvas">
      <div className="flex h-14 items-center justify-between border-b border-line px-3">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          취소
        </Button>
        <span className="font-semibold">누끼 보정</span>
        <Button variant="primary" size="sm" onClick={handleApply}>
          완료
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center p-3">
        <canvas
          ref={displayRef}
          width={original.width}
          height={original.height}
          className="bg-checker max-h-full max-w-full touch-none rounded-lg"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        />
      </div>

      <div className="space-y-3 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-2">
          <Button
            isFullWidth
            variant={mode === 'erase' ? 'primary' : 'secondary'}
            onClick={() => setMode('erase')}
          >
            지우개
          </Button>
          <Button
            isFullWidth
            variant={mode === 'restore' ? 'primary' : 'secondary'}
            onClick={() => setMode('restore')}
          >
            복구
          </Button>
          <Button onClick={handleUndo} disabled={undoCount === 0} aria-label="되돌리기">
            ↶
          </Button>
        </div>
        <label className="flex items-center gap-3 text-sm text-ink-muted">
          브러시
          <input
            type="range"
            min={6}
            max={90}
            value={brushSize}
            onChange={(event) => setBrushSize(Number(event.target.value))}
            className="flex-1 accent-accent"
          />
          <span className="w-8 text-right tabular-nums">{brushSize}</span>
        </label>
        <p className="text-xs text-ink-subtle">
          흐리게 보이는 부분이 지워진 영역입니다. 복구 모드로 문지르면 다시 살아납니다.
        </p>
      </div>
    </div>
  );
}
