import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createCanvas, getContext2d } from '@/shared/lib/image';
import { Button } from '@/shared/ui/Button';
import { inpaint } from './inpaint';

type BrushMode = 'erase' | 'restore' | 'fill';

/** 되돌리기 한 번 분량. 채우기는 색도 바꾸므로 바뀐 영역의 이전 색을 같이 둔다 */
type UndoEntry = {
  alpha: Uint8ClampedArray;
  colors?: { left: number; top: number; image: ImageData };
};

const MODE_HINTS: Record<BrushMode, string> = {
  erase: '흐리게 보이는 부분이 지워진 영역입니다.',
  restore: '문지르면 원본 사진이 다시 살아납니다.',
  fill: '손 등에 가려진 옷 부분을 칠하면 손을 떼는 순간 주변 옷 색으로 채워요. 지우지 않고 바로 칠해도 됩니다.',
};
/** 채우기 브러시 자국 색 (칠하는 동안만 보인다) */
const FILL_STROKE_COLOR = 'rgb(255 107 61)';
const FILL_STROKE_ALPHA = 0.5;
/** 채울 곳을 획보다 넓히는 폭 (이미지 픽셀) */
const FILL_GROW_PX = 2;

/** 상하좌우로 steps 픽셀만큼 영역을 넓힌다 */
function growRegion(region: Uint8Array, width: number, height: number, steps: number): void {
  for (let step = 0; step < steps; step++) {
    const before = region.slice();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (before[i]) continue;
        if (
          (x > 0 && before[i - 1]) ||
          (x < width - 1 && before[i + 1]) ||
          (y > 0 && before[i - width]) ||
          (y < height - 1 && before[i + width])
        ) {
          region[i] = 1;
        }
      }
    }
  }
}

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

/**
 * 편집할 색 canvas. 원본 위에 지금 누끼를 덮는다: 예전에 채우기로 바꾼 색이 다시 편집해도 남는다
 * (그 외 픽셀은 누끼 색 = 원본 색이라 결과가 같다).
 */
function createColors(original: HTMLCanvasElement, cutout: HTMLCanvasElement | null) {
  const colors = createCanvas(original.width, original.height);
  const ctx = getContext2d(colors, { willReadFrequently: true });
  ctx.drawImage(original, 0, 0);
  if (cutout) ctx.drawImage(cutout, 0, 0, colors.width, colors.height);
  return colors;
}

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

/** 색 위에 마스크(알파)를 씌운 결과. 미리보기와 최종 결과가 같은 함수로 만들어진다 */
function composite(
  target: HTMLCanvasElement,
  original: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  showGhost: boolean,
  stroke?: HTMLCanvasElement,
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
  if (stroke) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = FILL_STROKE_ALPHA;
    ctx.drawImage(stroke, 0, 0);
  }
  ctx.restore();
}

/**
 * 누끼 수동 보정 브러시. 자동 누끼는 100%가 불가능하므로 필수 (M1).
 * 지우개: 마스크를 지운다. 복구: 원본을 다시 드러낸다. 채우기: 가려진 옷 부분을 주변 색으로 채운다.
 */
export function CutoutEditor({ original, initialCutout, onApply, onCancel }: CutoutEditorProps) {
  const [mask] = useState(() => createMask(original, initialCutout));
  const [colors] = useState(() => createColors(original, initialCutout));
  const [stroke] = useState(() => createCanvas(original.width, original.height));
  const [fillMessage, setFillMessage] = useState<string>();
  const [mode, setMode] = useState<BrushMode>('erase');
  const [brushSize, setBrushSize] = useState(28);
  const [undoCount, setUndoCount] = useState(0);

  const displayRef = useRef<HTMLCanvasElement>(null);
  const undoStack = useRef<UndoEntry[]>([]);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  /** 이번 채우기 획이 지나간 범위 (이미지 좌표) */
  const strokeBounds = useRef<{
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    pad: number;
  } | null>(null);
  const frameRequest = useRef<number | null>(null);

  useEffect(() => {
    const display = displayRef.current;
    if (display) composite(display, colors, mask, true);
  }, [colors, mask]);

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
      if (display) composite(display, colors, mask, true, stroke);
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
    const isFill = mode === 'fill';
    if (isFill) {
      const pad = (brushSize * scale) / 2 + 4;
      const bounds = strokeBounds.current ?? {
        minX: to.x,
        minY: to.y,
        maxX: to.x,
        maxY: to.y,
        pad,
      };
      strokeBounds.current = {
        minX: Math.min(bounds.minX, from.x, to.x),
        minY: Math.min(bounds.minY, from.y, to.y),
        maxX: Math.max(bounds.maxX, from.x, to.x),
        maxY: Math.max(bounds.maxY, from.y, to.y),
        pad: Math.max(bounds.pad, pad),
      };
    }
    const ctx = getContext2d(isFill ? stroke : mask);
    ctx.save();
    ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = isFill ? FILL_STROKE_COLOR : '#000';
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
    undoStack.current.push({ alpha });
    if (undoStack.current.length > MAX_UNDO) undoStack.current.shift();
    setUndoCount(undoStack.current.length);
  };

  const handleUndo = () => {
    const entry = undoStack.current.pop();
    setUndoCount(undoStack.current.length);
    if (!entry) return;
    const image = new ImageData(mask.width, mask.height);
    for (let i = 0; i < entry.alpha.length; i++) image.data[i * 4 + 3] = entry.alpha[i] ?? 0;
    getContext2d(mask).putImageData(image, 0, 0);
    if (entry.colors) {
      getContext2d(colors).putImageData(entry.colors.image, entry.colors.left, entry.colors.top);
    }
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

  /** 칠한 자국 안을 주변 옷 색으로 채우고 마스크도 불투명하게 */
  const applyFill = () => {
    const bounds = strokeBounds.current;
    strokeBounds.current = null;
    if (!bounds) return;
    const left = Math.max(0, Math.floor(bounds.minX - bounds.pad));
    const top = Math.max(0, Math.floor(bounds.minY - bounds.pad));
    const right = Math.min(mask.width, Math.ceil(bounds.maxX + bounds.pad));
    const bottom = Math.min(mask.height, Math.ceil(bounds.maxY + bounds.pad));
    const width = right - left;
    const height = bottom - top;
    if (width <= 0 || height <= 0) return;

    const strokeCtx = getContext2d(stroke, { willReadFrequently: true });
    const strokeAlpha = strokeCtx.getImageData(left, top, width, height).data;
    strokeCtx.clearRect(0, 0, stroke.width, stroke.height);
    const maskCtx = getContext2d(mask, { willReadFrequently: true });
    const maskImage = maskCtx.getImageData(left, top, width, height);
    const colorsCtx = getContext2d(colors, { willReadFrequently: true });
    const colorImage = colorsCtx.getImageData(left, top, width, height);

    const target = new Uint8Array(width * height);
    const source = new Uint8Array(width * height);
    for (let i = 0; i < target.length; i++) {
      if ((strokeAlpha[i * 4 + 3] ?? 0) > 0) target[i] = 1;
    }
    // 획 가장자리 바로 밖의 손 윤곽(흐린 피부색 픽셀)이 옷 색으로 쓰이지 않게 채울 곳을 조금 넓힌다
    growRegion(target, width, height, FILL_GROW_PX);
    for (let i = 0; i < target.length; i++) {
      if (!target[i] && (maskImage.data[i * 4 + 3] ?? 0) > 128) source[i] = 1;
    }

    const before = new ImageData(colorImage.data.slice(), width, height);
    const filled = inpaint(colorImage.data, width, height, target, source);
    let count = 0;
    for (let i = 0; i < filled.length; i++) {
      if (filled[i]) {
        maskImage.data[i * 4 + 3] = 255;
        count++;
      }
    }
    if (count === 0) {
      setFillMessage('옷과 맞닿은 곳을 칠해주세요. 주변에 옷이 없으면 채울 색을 알 수 없어요.');
      // 바뀐 게 없으니 이번 획의 되돌리기 칸도 뺀다
      undoStack.current.pop();
      setUndoCount(undoStack.current.length);
    } else {
      setFillMessage(undefined);
      const last = undoStack.current.at(-1);
      if (last) last.colors = { left, top, image: before };
      colorsCtx.putImageData(colorImage, left, top);
      maskCtx.putImageData(maskImage, left, top);
    }
    scheduleRedraw();
  };

  const handlePointerEnd = () => {
    if (!lastPoint.current) return;
    lastPoint.current = null;
    if (mode === 'fill') applyFill();
  };

  const handleApply = () => {
    const result = createCanvas(original.width, original.height);
    composite(result, colors, mask, false);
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
          {(
            [
              ['erase', '지우개'],
              ['restore', '복구'],
              ['fill', '채우기'],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              className="min-w-0 flex-1 px-2"
              variant={mode === value ? 'primary' : 'secondary'}
              onClick={() => {
                setMode(value);
                setFillMessage(undefined);
              }}
            >
              {label}
            </Button>
          ))}
          <Button
            className="shrink-0"
            onClick={handleUndo}
            disabled={undoCount === 0}
            aria-label="되돌리기"
          >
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
        <p className={`text-xs ${fillMessage ? 'text-danger' : 'text-ink-subtle'}`}>
          {fillMessage ?? MODE_HINTS[mode]}
        </p>
      </div>
    </div>
  );
}
