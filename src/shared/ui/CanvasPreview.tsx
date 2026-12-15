import { useEffect, useRef } from 'react';

type CanvasPreviewProps = {
  canvas: HTMLCanvasElement;
  className?: string;
};

/** 메모리에 있는 canvas를 화면에 그린다 (인코딩 없이 미리보기) */
export function CanvasPreview({ canvas, className = '' }: CanvasPreviewProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const target = ref.current;
    const ctx = target?.getContext('2d');
    if (!target || !ctx) return;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(canvas, 0, 0);
  }, [canvas]);

  return <canvas ref={ref} width={canvas.width} height={canvas.height} className={className} />;
}
