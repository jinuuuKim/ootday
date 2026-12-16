// 채우기 브러시: 손 등에 가려진 옷 부분을 주변 옷 색으로 채운다 (라이브러리 없음, D-023).
// 1) 가로·세로 직선 보간: 같은 줄에서 양쪽 끝의 옷 색을 잇는다. 양 끝 색이 비슷한 방향(줄무늬가 이어지는
//    방향)을 더 믿어서 가로·세로 줄무늬가 끊기지 않는다.
// 2) 양쪽 끝이 없는 곳은 바깥에서 안쪽으로 한 겹씩 이웃 평균으로 채운다(onion peel).
// 단색·줄무늬 같은 단순한 무늬에 맞는 방식이다. 로고·복잡한 무늬는 흐릿하게 채워진다.

/** 대각선 이웃은 조금 덜 반영한다 */
const NEIGHBORS: readonly (readonly [number, number, number])[] = [
  [-1, 0, 1],
  [1, 0, 1],
  [0, -1, 1],
  [0, 1, 1],
  [-1, -1, 0.7],
  [1, -1, 0.7],
  [-1, 1, 0.7],
  [1, 1, 0.7],
];
/** 채운 뒤 경계를 부드럽게 하는 블러 횟수 */
const SMOOTH_PASSES = 1;
/** 양 끝 색 차이에 더하는 값. 작을수록 "양 끝 색이 같은 방향"을 더 강하게 고른다 */
const LINE_DIFF_BIAS = 12;
/** 덜 맞는 방향의 가중치가 더 맞는 방향의 이 비율보다 작으면 그 방향은 버린다 */
const MIN_DIRECTION_SHARE = 0.15;

const UNKNOWN = 0;
const KNOWN = 1;
const IGNORE = 2;

/**
 * pixels(영역 하나의 RGBA)에서 target=1인 픽셀을 source=1인 픽셀 색으로 채운다. 제자리에서 바꾼다.
 * 돌려주는 배열에서 1인 픽셀이 실제로 채워진 곳 (옷과 이어지지 않은 곳은 채우지 않는다).
 */
export function inpaint(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  target: Uint8Array,
  source: Uint8Array,
): Uint8Array {
  const state = new Uint8Array(width * height);
  for (let i = 0; i < state.length; i++) {
    state[i] = target[i] ? UNKNOWN : source[i] ? KNOWN : IGNORE;
  }
  const filled = new Uint8Array(width * height);

  const hasKnownNeighbor = (x: number, y: number) =>
    NEIGHBORS.some(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < width && ny < height && state[ny * width + nx] === KNOWN;
    });

  let layer: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (state[y * width + x] === UNKNOWN && hasKnownNeighbor(x, y)) layer.push(y * width + x);
    }
  }

  while (layer.length > 0) {
    // 한 겹의 색을 모두 계산한 뒤에 한꺼번에 KNOWN으로 바꾼다 (계산 순서에 따라 한쪽으로 쏠리지 않게)
    const colors = new Float32Array(layer.length * 3);
    layer.forEach((index, n) => {
      const x = index % width;
      const y = (index - x) / width;
      let r = 0;
      let g = 0;
      let b = 0;
      let weightSum = 0;
      for (const [dx, dy, weight] of NEIGHBORS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const neighbor = ny * width + nx;
        if (state[neighbor] !== KNOWN) continue;
        r += (pixels[neighbor * 4] ?? 0) * weight;
        g += (pixels[neighbor * 4 + 1] ?? 0) * weight;
        b += (pixels[neighbor * 4 + 2] ?? 0) * weight;
        weightSum += weight;
      }
      colors[n * 3] = r / weightSum;
      colors[n * 3 + 1] = g / weightSum;
      colors[n * 3 + 2] = b / weightSum;
    });
    layer.forEach((index, n) => {
      pixels[index * 4] = colors[n * 3] ?? 0;
      pixels[index * 4 + 1] = colors[n * 3 + 1] ?? 0;
      pixels[index * 4 + 2] = colors[n * 3 + 2] ?? 0;
      pixels[index * 4 + 3] = 255;
      state[index] = KNOWN;
      filled[index] = 1;
    });

    const next = new Set<number>();
    for (const index of layer) {
      const x = index % width;
      const y = (index - x) / width;
      for (const [dx, dy] of NEIGHBORS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        if (state[ny * width + nx] === UNKNOWN) next.add(ny * width + nx);
      }
    }
    layer = [...next];
  }

  // 직선 보간은 원래 옷 픽셀만 끝점으로 쓴다 (onion으로 채운 색은 끝점이 아니다)
  lineInterpolate(pixels, width, height, filled, source);
  smooth(pixels, width, height, filled, state);
  return filled;
}

/** 한쪽 끝만 있으면(옷 가장자리까지 칠했을 때) a = b = 그 끝, isOneSided */
type LineEnds = { a: number; b: number; t: number; span: number; isOneSided: boolean } | null;

/** 한 줄에서 index 양쪽으로 가장 가까운 옷 픽셀 둘. step은 1(가로) 또는 width(세로) */
function findEnds(
  position: number,
  length: number,
  at: (i: number) => number,
  source: Uint8Array,
): LineEnds {
  let before = position - 1;
  while (before >= 0 && !source[at(before)]) before--;
  let after = position + 1;
  while (after < length && !source[at(after)]) after++;
  const hasBefore = before >= 0;
  const hasAfter = after < length;
  if (!hasBefore && !hasAfter) return null;
  if (!hasBefore || !hasAfter) {
    // 남은 한쪽 색을 그대로 이어간다 (양쪽이 있는 경우보다 덜 믿는다)
    const end = hasBefore ? before : after;
    return { a: at(end), b: at(end), t: 0, span: 2 * Math.abs(position - end), isOneSided: true };
  }
  const span = after - before;
  return { a: at(before), b: at(after), t: (position - before) / span, span, isOneSided: false };
}

function lineInterpolate(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  filled: Uint8Array,
  source: Uint8Array,
): void {
  const original = pixels.slice();
  const channel = (index: number, c: number) => original[index * 4 + c] ?? 0;
  const [horizontalBias, verticalBias] = patternDirection(original, width, height, source);
  // 무늬와 어긋나는 방향은 아예 쓰지 않는다 (가로 줄무늬에서 세로로 이으면 흰 기둥이 생긴다)
  const minBias = Math.max(horizontalBias, verticalBias) * MIN_DIRECTION_SHARE;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      if (!filled[index]) continue;
      const lines = [
        { ends: findEnds(x, width, (i) => y * width + i, source), bias: horizontalBias },
        { ends: findEnds(y, height, (i) => i * width + x, source), bias: verticalBias },
      ];
      let weightSum = 0;
      const color = [0, 0, 0];
      for (const { ends: line, bias } of lines) {
        if (!line || bias < minBias) continue;
        let diff = line.isOneSided ? LINE_DIFF_BIAS : 0;
        for (let c = 0; c < 3; c++) diff += Math.abs(channel(line.a, c) - channel(line.b, c));
        const weight = bias / ((diff + LINE_DIFF_BIAS) ** 2 * line.span);
        for (let c = 0; c < 3; c++) {
          const value = channel(line.a, c) * (1 - line.t) + channel(line.b, c) * line.t;
          color[c] = (color[c] ?? 0) + value * weight;
        }
        weightSum += weight;
      }
      if (weightSum === 0) continue;
      for (let c = 0; c < 3; c++) pixels[index * 4 + c] = (color[c] ?? 0) / weightSum;
    }
  }
}

/** 채운 픽셀만 3×3 평균으로 부드럽게 (주변 옷 픽셀도 참고) */
function smooth(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  filled: Uint8Array,
  state: Uint8Array,
): void {
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    const copy = pixels.slice();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        if (!filled[index]) continue;
        let r = copy[index * 4] ?? 0;
        let g = copy[index * 4 + 1] ?? 0;
        let b = copy[index * 4 + 2] ?? 0;
        let count = 1;
        for (const [dx, dy] of NEIGHBORS) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const neighbor = ny * width + nx;
          if (state[neighbor] !== KNOWN) continue;
          r += copy[neighbor * 4] ?? 0;
          g += copy[neighbor * 4 + 1] ?? 0;
          b += copy[neighbor * 4 + 2] ?? 0;
          count++;
        }
        pixels[index * 4] = r / count;
        pixels[index * 4 + 1] = g / count;
        pixels[index * 4 + 2] = b / count;
      }
    }
  }
}

/**
 * 주변 옷 무늬의 방향. 가로 줄무늬는 세로로만 색이 바뀌므로(세로 기울기가 큼) 가로로 잇는 쪽에 무게를 준다.
 * [가로 가중치, 세로 가중치]. 단색이면 둘이 비슷하다.
 */
function patternDirection(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  source: Uint8Array,
): [number, number] {
  let horizontalChange = 0;
  let verticalChange = 0;
  const difference = (a: number, b: number) =>
    Math.abs((pixels[a * 4] ?? 0) - (pixels[b * 4] ?? 0)) +
    Math.abs((pixels[a * 4 + 1] ?? 0) - (pixels[b * 4 + 1] ?? 0)) +
    Math.abs((pixels[a * 4 + 2] ?? 0) - (pixels[b * 4 + 2] ?? 0));
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const index = y * width + x;
      if (!source[index]) continue;
      if (source[index + 1]) horizontalChange += difference(index, index + 1);
      if (source[index + width]) verticalChange += difference(index, index + width);
    }
  }
  const total = horizontalChange + verticalChange + 1;
  // 제곱해서 방향이 뚜렷할 때 확실히 한쪽을 고른다
  return [((verticalChange + 1) / total) ** 2, ((horizontalChange + 1) / total) ** 2];
}
