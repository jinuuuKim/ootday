import { CanvasTexture, SRGBColorSpace } from 'three';
import { createCanvas, getContext2d } from '@/shared/lib/image';

// 3B(옷 형태에 사진 입히기, D-026)용 사진 분석과 텍스처.
// 누끼는 옷을 펼쳐 찍은 정면 사진이라고 가정한다: 상의는 몸판 양옆으로 소매가 뻗어 있고,
// 하의는 허리 아래에서 두 다리로 갈라진다. 여기서 부위별 위치(행·열)를 찾아 옷 형태의 텍스처 좌표로 쓴다.

/** 이 알파보다 진하면 옷이 있는 픽셀 */
const OPAQUE = 128;
/** 텍스처(앞면 | 뒷면) 크기 */
const ATLAS_WIDTH = 1024;
const ATLAS_HEIGHT = 1024;

type Alpha = { width: number; height: number; isOpaque: (x: number, y: number) => boolean };

function readAlpha(canvas: HTMLCanvasElement): Alpha {
  const { width, height } = canvas;
  const data = getContext2d(canvas, { willReadFrequently: true }).getImageData(
    0,
    0,
    width,
    height,
  ).data;
  return {
    width,
    height,
    isOpaque: (x, y) => (data[(y * width + x) * 4 + 3] ?? 0) > OPAQUE,
  };
}

/** 한 행에서 옷이 이어진 구간들 [시작열, 끝열] */
function runsInRow(alpha: Alpha, y: number): [number, number][] {
  const runs: [number, number][] = [];
  let start = -1;
  for (let x = 0; x < alpha.width; x++) {
    if (alpha.isOpaque(x, y)) {
      if (start < 0) start = x;
    } else if (start >= 0) {
      runs.push([start, x - 1]);
      start = -1;
    }
  }
  if (start >= 0) runs.push([start, alpha.width - 1]);
  return runs;
}

function verticalExtent(alpha: Alpha): { top: number; bottom: number } {
  let top = 0;
  while (top < alpha.height - 1 && runsInRow(alpha, top).length === 0) top++;
  let bottom = alpha.height - 1;
  while (bottom > top && runsInRow(alpha, bottom).length === 0) bottom--;
  return { top, bottom };
}

/** 열별로 위·아래 끝 행 (없으면 -1) — 소매 띠를 찾을 때 */
type ColumnBand = { top: Int32Array; bottom: Int32Array };

/** 상의 사진의 부위 위치 (모두 픽셀 행·열) */
export type TopImage = {
  width: number;
  height: number;
  topRow: number;
  hemRow: number;
  /** 밑단 근처에서 잰 몸판 좌우 끝 */
  bodyLeft: number;
  bodyRight: number;
  /** 소매가 끝나는 열. 소매가 없으면 몸판 끝과 같다 */
  sleeveLeftEnd: number;
  sleeveRightEnd: number;
  band: ColumnBand;
  /** 열마다 옷이 시작하는 맨 윗줄 (없으면 -1). 어깨 경사를 따라 텍스처를 붙일 때 */
  topProfile: Int32Array;
  /** 목둘레(사진에서 가장 높은 부분: 옆목점·뒷목) 좌우 열 */
  neckLeft: number;
  neckRight: number;
};

export function analyzeTop(canvas: HTMLCanvasElement): TopImage {
  const alpha = readAlpha(canvas);
  const { top, bottom } = verticalExtent(alpha);
  const probeRow = Math.max(top, bottom - Math.round((bottom - top) * 0.05));
  const center = alpha.width / 2;
  const runs = runsInRow(alpha, probeRow);
  // 가운데를 지나거나 가장 가까운 구간이 몸판
  const body = runs.reduce<[number, number] | null>((best, run) => {
    const distance = (r: [number, number]) =>
      center >= r[0] && center <= r[1]
        ? 0
        : Math.min(Math.abs(center - r[0]), Math.abs(center - r[1]));
    return !best || distance(run) < distance(best) ? run : best;
  }, null) ?? [0, alpha.width - 1];

  // 소매는 위쪽 65% 안에서 몸판 바깥 열
  const sleeveLimit = top + Math.round((bottom - top) * 0.65);
  const band: ColumnBand = {
    top: new Int32Array(alpha.width).fill(-1),
    bottom: new Int32Array(alpha.width).fill(-1),
  };
  for (let x = 0; x < alpha.width; x++) {
    for (let y = top; y <= sleeveLimit; y++) {
      if (!alpha.isOpaque(x, y)) continue;
      if (band.top[x] === -1) band.top[x] = y;
      band.bottom[x] = y;
    }
  }
  const topProfile = new Int32Array(alpha.width).fill(-1);
  for (let x = 0; x < alpha.width; x++) {
    for (let y = top; y <= bottom; y++) {
      if (alpha.isOpaque(x, y)) {
        topProfile[x] = y;
        break;
      }
    }
  }
  // 목둘레: 맨 윗줄 근처(높이의 3%)까지 올라오는 열들. 어깨는 바깥으로 갈수록 내려간다
  const neckLimit = top + Math.max(2, Math.round((bottom - top) * 0.03));
  let neckLeft = Math.round(center);
  let neckRight = Math.round(center);
  for (let x = 0; x < alpha.width; x++) {
    const rowTop = topProfile[x] ?? -1;
    if (rowTop < 0 || rowTop > neckLimit) continue;
    neckLeft = Math.min(neckLeft, x);
    neckRight = Math.max(neckRight, x);
  }
  let sleeveRightEnd = body[1];
  for (let x = body[1]; x < alpha.width; x++) if (band.top[x] !== -1) sleeveRightEnd = x;
  let sleeveLeftEnd = body[0];
  for (let x = body[0]; x >= 0; x--) if (band.top[x] !== -1) sleeveLeftEnd = x;

  return {
    width: alpha.width,
    height: alpha.height,
    topRow: top,
    hemRow: bottom,
    bodyLeft: body[0],
    bodyRight: body[1],
    sleeveLeftEnd,
    sleeveRightEnd,
    band,
    topProfile,
    neckLeft,
    neckRight,
  };
}

/** 열의 맨 윗줄. 비어 있으면 가까운 열에서 */
export function topAt(image: TopImage, column: number): number {
  const x0 = Math.round(Math.min(image.width - 1, Math.max(0, column)));
  for (let d = 0; d < image.width; d++) {
    for (const x of [x0 - d, x0 + d]) {
      const row = image.topProfile[x];
      if (row !== undefined && row >= 0) return row;
    }
  }
  return image.topRow;
}

/** column 근처에서 띠가 있는 가장 가까운 열의 [위, 아래] */
export function bandAt(image: TopImage, column: number): [number, number] {
  const x0 = Math.round(Math.min(image.width - 1, Math.max(0, column)));
  for (let d = 0; d < image.width; d++) {
    for (const x of [x0 - d, x0 + d]) {
      const top = image.band.top[x];
      const bottom = image.band.bottom[x];
      if (top !== undefined && bottom !== undefined && top >= 0) return [top, bottom];
    }
  }
  return [image.topRow, image.hemRow];
}

/** 하의 사진의 부위 위치 */
export type BottomImage = {
  width: number;
  height: number;
  topRow: number;
  bottomRow: number;
  /** 두 다리가 갈라지기 시작하는 행 */
  crotchRow: number;
  centerColumn: number;
  /** 행별 [왼끝, 오른끝], 왼다리·오른다리(사진 기준) 구간 */
  full: [number, number][];
  leftLeg: [number, number][];
  rightLeg: [number, number][];
};

export function analyzeBottom(canvas: HTMLCanvasElement): BottomImage {
  const alpha = readAlpha(canvas);
  const { top, bottom } = verticalExtent(alpha);
  const waistRuns = runsInRow(alpha, top + Math.round((bottom - top) * 0.02));
  const waistLeft = waistRuns[0]?.[0] ?? 0;
  const waistRight = waistRuns[waistRuns.length - 1]?.[1] ?? alpha.width - 1;
  const centerColumn = Math.round((waistLeft + waistRight) / 2);

  // 아래에서 올라가며 가운데가 비어 있는 동안이 다리 사이
  let crotchRow = bottom;
  for (let y = bottom; y > top; y--) {
    const isGap = !alpha.isOpaque(centerColumn, y) && !alpha.isOpaque(centerColumn - 1, y);
    if (!isGap) break;
    crotchRow = y;
  }
  if (crotchRow >= bottom) crotchRow = top + Math.round((bottom - top) * 0.3);

  const full: [number, number][] = [];
  const leftLeg: [number, number][] = [];
  const rightLeg: [number, number][] = [];
  let previousFull: [number, number] = [waistLeft, waistRight];
  for (let y = 0; y < alpha.height; y++) {
    const runs = runsInRow(alpha, Math.min(bottom, Math.max(top, y)));
    const left = runs[0]?.[0];
    const right = runs[runs.length - 1]?.[1];
    const span: [number, number] =
      left !== undefined && right !== undefined ? [left, right] : previousFull;
    previousFull = span;
    full.push(span);
    const leftRuns = runs.filter((run) => run[0] < centerColumn);
    const rightRuns = runs.filter((run) => run[1] > centerColumn);
    leftLeg.push([
      span[0],
      Math.min(centerColumn, leftRuns[leftRuns.length - 1]?.[1] ?? centerColumn),
    ]);
    rightLeg.push([Math.max(centerColumn, rightRuns[0]?.[0] ?? centerColumn), span[1]]);
  }
  return {
    width: alpha.width,
    height: alpha.height,
    topRow: top,
    bottomRow: bottom,
    crotchRow,
    centerColumn,
    full,
    leftLeg,
    rightLeg,
  };
}

/**
 * 투명한 곳을 가까운 옷 색으로 번지게 채운다. 옷 모양은 3D 형태가 정하므로 텍스처에는 빈 곳이 없어야
 * 형태 가장자리(어깨·목둘레 등)에 구멍이 나지 않는다.
 */
function bleed(
  source: HTMLCanvasElement,
  width: number,
  height: number,
  blurPx = 0,
): HTMLCanvasElement {
  const out = createCanvas(width, height);
  const ctx = getContext2d(out);
  ctx.imageSmoothingQuality = 'high';
  // 맨 밑: 옷 평균색
  const tiny = createCanvas(1, 1);
  const tinyCtx = getContext2d(tiny, { willReadFrequently: true });
  tinyCtx.drawImage(source, 0, 0, 1, 1);
  const [r = 128, g = 128, b = 128, a = 255] = tinyCtx.getImageData(0, 0, 1, 1).data;
  const opacity = Math.max(1, a) / 255;
  ctx.fillStyle = `rgb(${r / opacity} ${g / opacity} ${b / opacity})`;
  ctx.fillRect(0, 0, width, height);
  // 크게 흐린 것부터 덮어서 옷 바깥으로 색이 번지게
  for (const blur of [48, 24, 12, 6, 3]) {
    ctx.filter = `blur(${blur}px)`;
    ctx.drawImage(source, 0, 0, width, height);
  }
  ctx.filter = blurPx > 0 ? `blur(${blurPx}px)` : 'none';
  ctx.drawImage(source, 0, 0, width, height);
  ctx.filter = 'none';
  return out;
}

/**
 * 뒷면 사진 대신: 행마다 옷 색을 평균 낸 그림. 가로 줄무늬·색 배치는 남고
 * 가슴 로고·글씨는 뒤에 찍히지 않는다. 세로 무늬(체크 등)는 뒤에서 단색이 된다.
 */
function rowAverage(cutout: HTMLCanvasElement): HTMLCanvasElement {
  const { width, height } = cutout;
  const pixels = getContext2d(cutout, { willReadFrequently: true }).getImageData(
    0,
    0,
    width,
    height,
  );
  const data = pixels.data;
  for (let y = 0; y < height; y++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    const rowStart = y * width * 4;
    for (let i = rowStart; i < rowStart + width * 4; i += 4) {
      if ((data[i + 3] ?? 0) <= OPAQUE) continue;
      r += data[i] ?? 0;
      g += data[i + 1] ?? 0;
      b += data[i + 2] ?? 0;
      count++;
    }
    if (count === 0) continue;
    // 옷 모양(알파)은 원본 그대로 두고 색만 행 평균으로
    for (let i = rowStart; i < rowStart + width * 4; i += 4) {
      data[i] = r / count;
      data[i + 1] = g / count;
      data[i + 2] = b / count;
    }
  }
  const out = createCanvas(width, height);
  getContext2d(out).putImageData(pixels, 0, 0);
  return out;
}

/** 앞면(왼쪽 절반) | 뒷면(오른쪽 절반) 텍스처. 좌표는 frontUv / backUv로 계산한다 */
export function buildAtlasTexture(cutout: HTMLCanvasElement): CanvasTexture {
  const half = ATLAS_WIDTH / 2;
  const atlas = createCanvas(ATLAS_WIDTH, ATLAS_HEIGHT);
  const ctx = getContext2d(atlas);
  ctx.drawImage(bleed(cutout, half, ATLAS_HEIGHT), 0, 0);
  ctx.drawImage(bleed(rowAverage(cutout), half, ATLAS_HEIGHT), half, 0);
  const texture = new CanvasTexture(atlas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** 앞·뒤 절반이 서로 번지지 않게 둘 경계 여유 (텍스처 좌표) */
const HALF_INSET = 0.004;

/** 사진의 (열, 행)을 텍스처 좌표로. 앞면이면 왼쪽 절반, 뒷면이면 오른쪽 절반 */
export function atlasUv(
  column: number,
  row: number,
  image: { width: number; height: number },
  isFront: boolean,
): [number, number] {
  const u = Math.min(1, Math.max(0, column / Math.max(1, image.width - 1)));
  const v = 1 - Math.min(1, Math.max(0, row / Math.max(1, image.height - 1)));
  return [(isFront ? 0 : 0.5) + HALF_INSET + u * (0.5 - HALF_INSET * 2), v];
}
