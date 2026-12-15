import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Button } from '@/shared/ui/Button';

type PhotoPickerProps = {
  onPick: (file: File) => void;
};

/** 파일 선택 · 드래그앤드롭 · 카메라 촬영 (M1) */
export function PhotoPicker({ onPick }: PhotoPickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage('사진 파일만 올릴 수 있습니다.');
      return;
    }
    setErrorMessage(undefined);
    onPick(file);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    accept(event.target.files?.[0]);
    // 같은 파일을 다시 골라도 change가 나도록 비운다
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    accept(event.dataTransfer.files[0]);
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition ${
          isDragging ? 'border-accent bg-accent/10' : 'border-line bg-surface'
        }`}
      >
        <span className="text-4xl">👕</span>
        <p className="font-medium">옷 사진을 올려주세요</p>
        <p className="text-sm text-ink-muted">
          배경이 단색이면 바로 지워지고, 아니면 AI가 배경을 지웁니다.
        </p>
        <p className="hidden text-sm text-ink-subtle sm:block">
          사진을 여기로 끌어다 놓아도 됩니다.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" onClick={() => cameraInputRef.current?.click()}>
          카메라로 촬영
        </Button>
        <Button onClick={() => fileInputRef.current?.click()}>사진 선택</Button>
      </div>
      {errorMessage && <p className="text-sm text-danger">{errorMessage}</p>}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChange}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
}
