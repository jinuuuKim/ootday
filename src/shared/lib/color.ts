import { createCanvas, getContext2d, resizeToCanvas } from './image';

/**
 * 옷 색상 팔레트. Item.colorPrimary에는 hex가 아니라 이 팔레트의 id(색상명)를 저장한다.
 * 같은 "네이비"도 사진마다 hex가 달라서, 필터·추천·대시보드에서 묶으려면 이름이 필요하다.
 */
export const COLOR_PALETTE = [
  { id: 'black', label: '블랙', hex: '#141414' },
  { id: 'charcoal', label: '차콜', hex: '#3d3f43' },
  { id: 'gray', label: '그레이', hex: '#8d9094' },
  { id: 'white', label: '화이트', hex: '#f4f4f2' },
  { id: 'ivory', label: '아이보리', hex: '#ece4d0' },
  { id: 'beige', label: '베이지', hex: '#cfb68f' },
  { id: 'brown', label: '브라운', hex: '#6e4a2e' },
  { id: 'khaki', label: '카키', hex: '#6f6a3d' },
  { id: 'green', label: '그린', hex: '#3d7a4f' },
  { id: 'navy', label: '네이비', hex: '#1e2a47' },
  { id: 'blue', label: '블루', hex: '#3a6db3' },
  { id: 'skyblue', label: '스카이블루', hex: '#9cc4e8' },
  { id: 'purple', label: '퍼플', hex: '#6c4b91' },
  { id: 'pink', label: '핑크', hex: '#e6a4ba' },
  { id: 'red', label: '레드', hex: '#b5333a' },
  { id: 'burgundy', label: '버건디', hex: '#6b1f30' },
  { id: 'orange', label: '오렌지', hex: '#df7a35' },
  { id: 'yellow', label: '옐로', hex: '#e8c945' },
] as const;

export type PaletteColor = (typeof COLOR_PALETTE)[number];
export type PaletteColorId = PaletteColor['id'];

export function findPaletteColor(id: string | undefined): PaletteColor | undefined {
  return COLOR_PALETTE.find((color) => color.id === id);
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

/** 사람 눈의 민감도를 반영한 RGB 거리 (redmean 근사) */
function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  const rMean = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db);
}

export function nearestPaletteColor(rgb: [number, number, number]): PaletteColor {
  let best: PaletteColor = COLOR_PALETTE[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const color of COLOR_PALETTE) {
    const distance = colorDistance(rgb, hexToRgb(color.hex));
    if (distance < bestDistance) {
      best = color;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * 불투명 픽셀 중 가장 많은 색을 팔레트로 스냅한다. 등록 폼의 색상 기본값 제안용.
 * 누끼가 있으면 누끼를 넣어야 배경색이 섞이지 않는다.
 */
export function suggestPaletteColor(source: HTMLCanvasElement): PaletteColor {
  const small = resizeToCanvas(source, 64);
  const sample = createCanvas(small.width, small.height);
  const ctx = getContext2d(sample, { willReadFrequently: true });
  ctx.drawImage(small, 0, 0);
  const data = ctx.getImageData(0, 0, sample.width, sample.height).data;

  // 채널당 4비트로 양자화한 히스토그램에서 최빈 구간의 평균색을 쓴다
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if ((data[i + 3] ?? 0) < 200) continue;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    bucket.count += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }

  let top: { count: number; r: number; g: number; b: number } | undefined;
  for (const bucket of buckets.values()) {
    if (!top || bucket.count > top.count) top = bucket;
  }
  if (!top) return COLOR_PALETTE[0];
  return nearestPaletteColor([top.r / top.count, top.g / top.count, top.b / top.count]);
}
