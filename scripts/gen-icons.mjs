// 앱 아이콘 생성기. 외부 라이브러리 없이 PNG를 직접 그린다 (Node 내장 zlib만 사용).
// 실행: node scripts/gen-icons.mjs → public/icons/*.png, public/favicon.svg
// 디자인: 피치→코랄 대각 그라데이션 + 흰 티셔츠 실루엣 (DECISIONS.md D-016 색)
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const FROM = [255, 205, 172]; // 왼쪽 위 (살구)
const TO = [255, 122, 82]; // 오른쪽 아래 (코랄)

// 100×100 상자 기준 티셔츠 외곽선 (시계 방향)
const SHIRT = [
  [30, 18],
  [40, 18],
  [43, 22],
  [47, 24.5],
  [50, 25],
  [53, 24.5],
  [57, 22],
  [60, 18],
  [70, 18],
  [86, 31],
  [79, 43],
  [71, 38],
  [71, 82],
  [29, 82],
  [29, 38],
  [21, 43],
  [14, 31],
];

function isInside(polygon, x, y) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** scale: 티셔츠가 아이콘에서 차지하는 비율 (maskable은 안전 영역 때문에 더 작게) */
function render(size, scale) {
  const pixels = Buffer.alloc(size * size * 4);
  const samples = 4; // 4×4 슈퍼샘플링으로 가장자리를 부드럽게
  const offset = (1 - scale) / 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let covered = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = (px + (sx + 0.5) / samples) / size;
          const v = (py + (sy + 0.5) / samples) / size;
          const x = ((u - offset) / scale) * 100;
          const y = ((v - offset) / scale) * 100 + 0.5; // 시각적 중심 보정
          if (isInside(SHIRT, x, y)) covered++;
        }
      }
      const coverage = covered / (samples * samples);
      const t = (px + py) / (2 * (size - 1));
      const index = (py * size + px) * 4;
      for (let c = 0; c < 3; c++) {
        const background = FROM[c] + (TO[c] - FROM[c]) * t;
        pixels[index + c] = Math.round(background + (255 - background) * coverage);
      }
      pixels[index + 3] = 255;
    }
  }
  return encodePng(size, pixels);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    rows[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function faviconSvg() {
  const points = SHIRT.map(([x, y]) => `${x},${y}`).join(' ');
  const rgb = (c) => `rgb(${c.join(' ')})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${rgb(FROM)}"/><stop offset="1" stop-color="${rgb(TO)}"/>
  </linearGradient></defs>
  <rect width="100" height="100" rx="22" fill="url(#g)"/>
  <polygon points="${points}" fill="#fff" transform="translate(50 50.5) scale(0.62) translate(-50 -50)"/>
</svg>
`;
}

const outDir = new URL('../public/icons/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const targets = [
  ['icon-192.png', 192, 0.62],
  ['icon-512.png', 512, 0.62],
  ['maskable-512.png', 512, 0.5],
  ['apple-touch-icon-180.png', 180, 0.62],
];
for (const [name, size, scale] of targets) {
  writeFileSync(new URL(name, outDir), render(size, scale));
  console.log(`public/icons/${name}`);
}
writeFileSync(new URL('../public/favicon.svg', import.meta.url), faviconSvg());
console.log('public/favicon.svg');
