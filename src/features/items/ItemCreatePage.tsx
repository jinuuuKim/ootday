import { useState } from 'react';
import { goBack, navigate } from '@/app/router';
import { suggestPaletteColor } from '@/shared/lib/color';
import { encodeCutout, makeThumbnail } from '@/shared/lib/image';
import { Button } from '@/shared/ui/Button';
import { PageHeader } from '@/shared/ui/PageHeader';
import { CutoutWorkbench } from './cutout/CutoutWorkbench';
import { prepareOriginal, type PreparedOriginal } from './cutout/prepareOriginal';
import { useCutoutJob, type CutoutMethod } from './cutout/useCutoutJob';
import { ItemForm } from './ItemForm';
import { emptyFields } from './itemFormState';
import type { ItemFields } from './itemService';
import { useItemStore } from './itemStore';
import { PhotoPicker } from './PhotoPicker';

type Step = 'pick' | 'image' | 'form';

/** 등록 흐름: 사진 고르기 → 누끼 확인·보정 → 정보 입력 */
export function ItemCreatePage() {
  const addItem = useItemStore((state) => state.add);
  const cutoutControls = useCutoutJob();

  const [step, setStep] = useState<Step>('pick');
  const [original, setOriginal] = useState<PreparedOriginal>();
  const [cutout, setCutout] = useState<HTMLCanvasElement | null>(null);
  const [method, setMethod] = useState<CutoutMethod | 'manual' | null>(null);
  const [initialFields, setInitialFields] = useState<ItemFields>();
  const [errorMessage, setErrorMessage] = useState<string>();
  const [isPreparing, setIsPreparing] = useState(false);

  const handlePick = async (file: File) => {
    setErrorMessage(undefined);
    setIsPreparing(true);
    setStep('image');
    try {
      const prepared = await prepareOriginal(file);
      setOriginal(prepared);
      setCutout(null);
      setMethod(null);
      setIsPreparing(false);
      const result = await cutoutControls.runAuto(prepared.canvas, prepared.blob);
      if (result) {
        setCutout(result.canvas);
        setMethod(result.method);
      }
    } catch (error) {
      setIsPreparing(false);
      setStep('pick');
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const handleNext = () => {
    if (!original) return;
    // 색상 기본값은 누끼(배경 제외)에서 뽑는다. 폼에서 바꿀 수 있다
    const suggested = suggestPaletteColor(cutout ?? original.canvas);
    setInitialFields((current) => current ?? emptyFields(suggested.id));
    setStep('form');
  };

  const handleSubmit = async (fields: ItemFields) => {
    if (!original) return;
    const [cutoutBlob, thumbnail] = await Promise.all([
      cutout ? encodeCutout(cutout) : Promise.resolve(undefined),
      makeThumbnail(original.canvas, cutout),
    ]);
    const item = await addItem(fields, { original: original.blob, cutout: cutoutBlob, thumbnail });
    navigate({ name: 'itemDetail', id: item.id, isJustCreated: true }, { replace: true });
  };

  const handleBack = () => {
    if (step === 'form') setStep('image');
    else if (step === 'image' && !cutoutControls.isRunning) setStep('pick');
    else if (step === 'pick') goBack({ name: 'items' });
  };

  return (
    <div className="pb-8">
      <PageHeader
        title={step === 'form' ? '정보 입력' : step === 'image' ? '누끼 확인' : '옷 등록'}
        onBack={handleBack}
      />
      <div className="mx-auto max-w-md space-y-4 p-4">
        {step === 'pick' && (
          <>
            <PhotoPicker onPick={(file) => void handlePick(file)} />
            {errorMessage && <p className="text-sm text-danger">{errorMessage}</p>}
          </>
        )}

        {step === 'image' && (
          <>
            {isPreparing || !original ? (
              <div className="glass flex aspect-square items-center justify-center rounded-3xl text-ink-muted">
                사진 준비 중…
              </div>
            ) : (
              <CutoutWorkbench
                original={original.canvas}
                originalBlob={original.blob}
                cutout={cutout}
                method={method}
                controls={cutoutControls}
                onCutoutChange={(next, nextMethod) => {
                  setCutout(next);
                  setMethod(nextMethod);
                }}
              />
            )}
            <Button
              variant="primary"
              isFullWidth
              disabled={!original || cutoutControls.isRunning}
              onClick={handleNext}
            >
              다음
            </Button>
          </>
        )}

        {/* 누끼 화면으로 돌아갔다 와도 입력한 값이 남도록 폼은 숨기기만 한다 */}
        {initialFields && (
          <div className={step === 'form' ? '' : 'hidden'}>
            <ItemForm
              initialFields={initialFields}
              submitLabel="옷장에 추가"
              onSubmit={handleSubmit}
            />
          </div>
        )}
      </div>
    </div>
  );
}
