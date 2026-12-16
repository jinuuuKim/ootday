import { useState } from 'react';
import { blobToCanvas } from '@/shared/lib/image';
import { removeBackgroundWithAi } from './aiCutout';
import { buildRefineInput, mergeRefined } from './refineCutout';
import { removeSolidBackground } from './solidBackground';

export type CutoutMethod = 'solid' | 'ai';

export type CutoutJob =
  | { kind: 'idle' }
  | { kind: 'running'; step: 'solid' | 'download' | 'inference'; ratio?: number }
  | { kind: 'error'; message: string };

export type CutoutResult = { canvas: HTMLCanvasElement; method: CutoutMethod } | null;

export type CutoutJobControls = {
  job: CutoutJob;
  isRunning: boolean;
  runAuto: (original: HTMLCanvasElement, originalBlob: Blob) => Promise<CutoutResult>;
  runAi: (original: HTMLCanvasElement, originalBlob: Blob) => Promise<CutoutResult>;
  runSolid: (original: HTMLCanvasElement) => Promise<CutoutResult>;
  /** 지금 누끼에서 남긴 영역만 AI로 다시 다듬는다. 지운 곳은 되살리지 않는다 */
  runRefine: (original: HTMLCanvasElement, cutout: HTMLCanvasElement) => Promise<CutoutResult>;
};

/** 스피너가 실제로 그려진 뒤에 무거운 동기 작업을 시작하기 위해 한 프레임 쉰다 */
async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

/**
 * 누끼 실행 상태. 등록·수정 화면이 이벤트 핸들러에서 직접 호출하고, 워크벤치는 상태만 그린다.
 * 결과는 원본과 같은 크기의 canvas. 저장해두고 재사용하며 매번 다시 추론하지 않는다 (M1 주의사항).
 */
export function useCutoutJob(): CutoutJobControls {
  const [job, setJob] = useState<CutoutJob>({ kind: 'idle' });

  const runSolid = async (original: HTMLCanvasElement): Promise<CutoutResult> => {
    setJob({ kind: 'running', step: 'solid' });
    await nextFrame();
    const canvas = removeSolidBackground(original);
    if (!canvas) {
      setJob({
        kind: 'error',
        message: '배경이 한 가지 색이 아니라서 빠른 처리를 못 했습니다. AI 누끼를 써보세요.',
      });
      return null;
    }
    setJob({ kind: 'idle' });
    return { canvas, method: 'solid' };
  };

  /** AI 실행 + 진행 상태 표시. 결과는 입력과 같은 크기의 canvas */
  const inferWithProgress = async (
    image: Blob,
    size: { width: number; height: number },
  ): Promise<HTMLCanvasElement> => {
    const blob = await removeBackgroundWithAi(image, (progress) => {
      setJob(
        progress.phase === 'download'
          ? { kind: 'running', step: 'download', ratio: progress.ratio }
          : { kind: 'running', step: 'inference' },
      );
    });
    return blobToCanvas(blob, size);
  };

  const runAi = async (original: HTMLCanvasElement, originalBlob: Blob): Promise<CutoutResult> => {
    setJob({ kind: 'running', step: 'inference' });
    try {
      const canvas = await inferWithProgress(originalBlob, {
        width: original.width,
        height: original.height,
      });
      setJob({ kind: 'idle' });
      return { canvas, method: 'ai' };
    } catch (error) {
      setJob({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
      return null;
    }
  };

  const runRefine = async (
    original: HTMLCanvasElement,
    cutout: HTMLCanvasElement,
  ): Promise<CutoutResult> => {
    setJob({ kind: 'running', step: 'inference' });
    await nextFrame();
    try {
      const input = await buildRefineInput(original, cutout);
      if (!input) {
        setJob({
          kind: 'error',
          message: '남은 영역이 없어요. 브러시로 옷 부분을 복원한 뒤 다시 시도하세요.',
        });
        return null;
      }
      const aiResult = await inferWithProgress(input.blob, {
        width: input.rect.width,
        height: input.rect.height,
      });
      const canvas = mergeRefined(original, input, aiResult);
      setJob({ kind: 'idle' });
      return { canvas, method: 'ai' };
    } catch (error) {
      setJob({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
      return null;
    }
  };

  /** 단색 배경이면 즉시, 아니면 AI로 */
  const runAuto = async (
    original: HTMLCanvasElement,
    originalBlob: Blob,
  ): Promise<CutoutResult> => {
    setJob({ kind: 'running', step: 'solid' });
    await nextFrame();
    const canvas = removeSolidBackground(original);
    if (canvas) {
      setJob({ kind: 'idle' });
      return { canvas, method: 'solid' };
    }
    return runAi(original, originalBlob);
  };

  return { job, isRunning: job.kind === 'running', runAuto, runAi, runSolid, runRefine };
}
