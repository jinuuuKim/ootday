import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { CanvasPreview } from '@/shared/ui/CanvasPreview';
import { CutoutEditor } from './CutoutEditor';
import type { CutoutJob, CutoutJobControls, CutoutMethod } from './useCutoutJob';

type CutoutWorkbenchProps = {
  original: HTMLCanvasElement;
  originalBlob: Blob;
  cutout: HTMLCanvasElement | null;
  /** 마지막으로 누끼를 만든 방법. 안내 문구에만 쓴다 */
  method: CutoutMethod | 'manual' | 'stored' | null;
  controls: CutoutJobControls;
  onCutoutChange: (
    cutout: HTMLCanvasElement | null,
    method: CutoutMethod | 'manual' | null,
  ) => void;
};

function JobStatus({ job }: { job: CutoutJob }) {
  if (job.kind === 'error') {
    return <p className="rounded-2xl bg-danger/10 p-4 text-sm text-danger">{job.message}</p>;
  }
  if (job.kind !== 'running') return null;

  if (job.step === 'download') {
    const percent = Math.round((job.ratio ?? 0) * 100);
    return (
      <div className="glass space-y-2 rounded-2xl p-4 text-sm">
        <p>AI 모델 받는 중… {percent}%</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-accent-soft">
          <div
            className="bg-accent-gradient h-full transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="text-xs text-ink-subtle">
          처음 한 번만 받습니다 (약 80MB). 와이파이에서 하는 걸 권장합니다.
        </p>
      </div>
    );
  }
  return (
    <p className="glass flex items-center gap-2 rounded-2xl p-4 text-sm">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      {job.step === 'solid' ? '배경 확인 중…' : '배경 지우는 중… (10초 정도 걸릴 수 있어요)'}
    </p>
  );
}

const METHOD_NOTES: Record<NonNullable<CutoutWorkbenchProps['method']>, string> = {
  solid: '단색 배경을 빠르게 지웠어요. 가장자리가 어색하면 보정하세요.',
  ai: 'AI로 배경을 지웠어요. 남은 부분은 브러시로 지우고 "AI로 다시"를 누르면 가장자리를 다듬어요.',
  manual: '보정했어요. "AI로 다시"를 누르면 지운 곳은 그대로 두고 가장자리를 다듬어요.',
  stored: '저장된 누끼입니다.',
};

/** 누끼 결과를 보여주고 다시 하기·보정·누끼 없이 쓰기를 고르는 화면. 등록·수정이 같이 쓴다 */
export function CutoutWorkbench({
  original,
  originalBlob,
  cutout,
  method,
  controls,
  onCutoutChange,
}: CutoutWorkbenchProps) {
  const [isEditing, setIsEditing] = useState(false);
  const { job, isRunning } = controls;

  // 누끼가 있으면 처음부터 다시 하지 않고, 지금 남긴 영역을 AI가 다듬는다 (브러시로 지운 곳은 유지)
  const handleRunAi = async () => {
    const result = cutout
      ? await controls.runRefine(original, cutout)
      : await controls.runAi(original, originalBlob);
    if (result) onCutoutChange(result.canvas, result.method);
  };

  const handleRunSolid = async () => {
    const result = await controls.runSolid(original);
    if (result) onCutoutChange(result.canvas, result.method);
  };

  return (
    <div className="space-y-3">
      <div className="bg-checker flex aspect-square items-center justify-center overflow-hidden rounded-3xl shadow-soft ring-1 ring-surface">
        <CanvasPreview canvas={cutout ?? original} className="max-h-full max-w-full" />
      </div>

      <JobStatus job={job} />
      {!isRunning && job.kind !== 'error' && (
        <p className="text-sm text-ink-muted">
          {cutout && method ? METHOD_NOTES[method] : '누끼 없이 원본 사진을 씁니다.'}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button disabled={isRunning} onClick={() => setIsEditing(true)}>
          브러시 보정
        </Button>
        <Button disabled={isRunning} onClick={() => void handleRunAi()}>
          {cutout ? 'AI로 다시' : 'AI 누끼'}
        </Button>
        <Button disabled={isRunning} onClick={() => void handleRunSolid()}>
          단색 배경 지우기
        </Button>
        <Button
          variant="ghost"
          disabled={isRunning || !cutout}
          onClick={() => onCutoutChange(null, null)}
        >
          누끼 없이 쓰기
        </Button>
      </div>

      {isEditing && (
        <CutoutEditor
          original={original}
          initialCutout={cutout}
          onCancel={() => setIsEditing(false)}
          onApply={(result) => {
            setIsEditing(false);
            onCutoutChange(result, 'manual');
          }}
        />
      )}
    </div>
  );
}
