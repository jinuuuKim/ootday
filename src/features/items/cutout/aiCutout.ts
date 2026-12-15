export type AiCutoutProgress = { phase: 'download'; ratio: number } | { phase: 'inference' };

/**
 * 기본 모델(isnet_fp16, 약 80MB). 양자화 모델(isnet_quint8, 약 40MB)보다 가장자리 품질이 좋아
 * 브러시 보정이 덜 필요하다. 모델은 첫 실행 때 한 번 받고 브라우저 캐시에 남는다.
 * 모델·wasm은 IMG.LY CDN(staticimgly.com)에서 받는다. 사진 자체는 기기 밖으로 나가지 않는다.
 */
const MODEL = 'isnet_fp16';

/**
 * AI 배경 제거. 라이브러리가 크므로(ONNX 런타임 포함) 처음 쓸 때만 불러온다.
 * 결과는 입력과 같은 크기의 투명 PNG.
 */
export async function removeBackgroundWithAi(
  image: Blob,
  onProgress?: (progress: AiCutoutProgress) => void,
): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal');

  const downloads = new Map<string, { current: number; total: number }>();
  const handleProgress = (key: string, current: number, total: number) => {
    if (key.startsWith('fetch:')) {
      downloads.set(key, { current, total });
      let sumCurrent = 0;
      let sumTotal = 0;
      for (const entry of downloads.values()) {
        sumCurrent += entry.current;
        sumTotal += entry.total;
      }
      onProgress?.({ phase: 'download', ratio: sumTotal > 0 ? sumCurrent / sumTotal : 0 });
    } else if (key.startsWith('compute:')) {
      onProgress?.({ phase: 'inference' });
    }
  };

  try {
    return await removeBackground(image, {
      model: MODEL,
      output: { format: 'image/png' },
      progress: handleProgress,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `자동 누끼에 실패했습니다. 네트워크 연결을 확인하고 다시 시도하세요. (${detail})`,
      { cause: error },
    );
  }
}
