import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FitTag, Item } from '@/shared/types/item';
import {
  analyzeBottom,
  analyzeTop,
  atlasUv,
  bandAt,
  topAt,
  type BottomImage,
  type TopImage,
} from './garmentImage';
import { LAYER_ORDER } from './garmentLayout';
import {
  ARM_ANGLE,
  SEGMENTS,
  SHOULDER_CAP_RADIUS,
  SHOULDER_JOINT,
  armAt,
  armFrame,
  legAt,
  loft,
  torsoAt,
  UP,
  X,
  Z,
  type Ring,
} from './mannequinGeometry';

// 3B 시험판 (D-026): 몸을 감싸는 옷 형태를 코드로 만들고 누끼 사진을 부위별로 입힌다.
// 지금은 반팔 티셔츠와 긴바지만. 나머지 종류는 3A 판(garmentGeometry.ts)으로 남는다.
// 형태는 마네킹 몸 표(mannequinGeometry.ts)를 바깥으로 부풀리되, 가슴·엉덩이 아래로는 곧게 떨어지게 하고
// 아래쪽에 잔주름 물결을 넣는다 (천 시뮬레이션은 아님).

const TEE_SUBCATEGORIES = new Set(['short_sleeve_tee']);
const PANTS_SUBCATEGORIES = new Set(['denim', 'slacks', 'cotton_pants', 'jogger']);

export type MeshKind = 'tee' | 'pants';

export function meshKindOf(item: Item): MeshKind | null {
  if (!item.subcategory) return null;
  if (item.category === 'top' && TEE_SUBCATEGORIES.has(item.subcategory)) return 'tee';
  if (item.category === 'bottom' && PANTS_SUBCATEGORIES.has(item.subcategory)) return 'pants';
  return null;
}

/** 핏에 따른 몸과 옷 사이 여유 (cm) */
const EASE: Record<FitTag, number> = { slim: 1.2, regular: 2.4, over: 4.6 };
/** 겹쳐 입을 때 바깥 옷이 안쪽 옷을 뚫지 않도록 층마다 더 부풀리는 양 (cm) */
const LAYER_GAP = 1.2;
/** 앞판(정면, +Z)과 뒤판 각도 구간. w 축이 +Z 이므로 sin > 0 이 앞 */
const FRONT_ARC: [number, number] = [0, Math.PI];
const BACK_ARC: [number, number] = [Math.PI, Math.PI * 2];
/** 이음매에서 앞판·뒤판 법선을 이어 붙여 줄이 보이지 않게 하는 기준 각 */
const CREASE_ANGLE = Math.PI / 3;

function easeOf(item: Item): number {
  return EASE[item.fitTag ?? 'regular'] + LAYER_ORDER[item.category] * LAYER_GAP;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** 엉덩이 아래에서는 다리가 몸통보다 바깥으로 나온다. 옷은 둘 중 넓은 쪽을 감싼다 */
function bodyEnvelope(y: number): { rx: number; rz: number; cz: number } {
  const torso = torsoAt(y);
  // 엉덩이 근처에서 다리 감싸기로 부드럽게 넘어간다 (갑자기 바뀌면 옷 옆선에 턱이 생긴다)
  const legWeight = clamp01((101 - y) / 9);
  if (legWeight === 0) return torso;
  const leg = legAt(y);
  const legRx = Math.max(torso.rx, leg.x + leg.rx);
  // 두 다리 앞뒤 면까지 감싸려면 타원이 x = 다리 가운데에서도 다리 두께만큼 나와 있어야 한다
  const share = Math.min(0.95, leg.x / legRx);
  const legRz = Math.max(torso.rz, (leg.rz + Math.abs(leg.cz)) / Math.sqrt(1 - share * share));
  return {
    ...torso,
    rx: torso.rx + (legRx - torso.rx) * legWeight,
    rz: torso.rz + (legRz - torso.rz) * legWeight,
  };
}

function frontAndBack(build: (arc: [number, number], isFront: boolean) => BufferGeometry) {
  return [build(FRONT_ARC, true), build(BACK_ARC, false)];
}

function finish(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  if (!merged) throw new Error('옷 형태를 합치지 못했어요');
  const smooth = toCreasedNormals(merged, CREASE_ANGLE);
  merged.dispose();
  return smooth;
}

/** 바지 허리·엉덩이는 오버핏이어도 이 이상 부풀리지 않는다 (오버핏은 다리 통에서 드러난다) */
const PANTS_HIP_MAX_EASE = 3.6;
/** 상의 몸판이 바지 허리보다 최소 이만큼 바깥 */
const TOP_OVER_PANTS = 2;

// ── 공통: 늘어짐 ───────────────────────────────────────────

/**
 * 점 하나씩 계산하는 면 (loft의 일반형). 고리마다 둘레 위치가 달라지는 옷(앞이 파인 목둘레, 아래로
 * 늘어지는 몸판)에 쓴다. 고리는 아래 → 위 순서, 좌표계는 u = X, w = Z (loft와 같은 감는 방향)
 */
function surface(
  ringCount: number,
  arc: [number, number],
  pointAt: (ringIndex: number, angle: number) => [number, number, number],
  uvAt: (ringIndex: number, angle: number, point: [number, number, number]) => [number, number],
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < ringCount; i++) {
    for (let j = 0; j <= SEGMENTS; j++) {
      const angle = arc[0] + (j / SEGMENTS) * (arc[1] - arc[0]);
      const point = pointAt(i, angle);
      positions.push(...point);
      uvs.push(...uvAt(i, angle, point));
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < SEGMENTS; j++) {
      const a = i * (SEGMENTS + 1) + j;
      const b = a + SEGMENTS + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** 둘레 방향 잔주름 모양 (-1~1). 천이 늘어지며 생기는 세로 물결 */
function foldWave(angle: number): number {
  return 0.6 * Math.sin(6 * angle + 1.3) + 0.4 * Math.sin(10 * angle + 0.4);
}

/** 위에서 아래로 내려오며 지금까지의 최댓값. 천은 가장 튀어나온 곳(가슴·엉덩이)에서 곧게 떨어진다 */
function hangingMax(from: number, to: number, value: (y: number) => number): (y: number) => number {
  const values = new Map<number, number>();
  let running = -Infinity;
  for (let y = Math.ceil(from); y >= Math.floor(to); y--) {
    running = Math.max(running, value(y));
    values.set(y, running);
  }
  return (y) => {
    const key = Math.min(Math.ceil(from), Math.max(Math.floor(to), Math.round(y)));
    return Math.max(values.get(key) ?? value(y), value(y));
  };
}

// ── 반팔 티셔츠 ─────────────────────────────────────────────

/** 옆목점(어깨 솔기가 목에 닿는 곳) 높이. 사진 맨 윗줄이 여기 온다 */
const TEE_NECK_Y = 148;
/** 목둘레가 앞·뒤에서 파이는 깊이 (cm). 사진 속 안쪽 뒷목(라벨)이 앞에 보이지 않게 앞은 깊게 */
const NECK_FRONT_DROP = 6;
const NECK_BACK_DROP = 1.5;
/** 목둘레 시보리는 몸에 붙는다 */
const NECK_EASE = 1.2;
/** 사진에서 앞 목둘레 가장자리가 목 너비의 몇 배만큼 내려와 있는지 (라운드넥 기준) */
const FRONT_NECK_DROP_RATIO = 0.27;
/** 이 높이(가슴 아래)부터 몸판은 몸을 따라 들어가지 않고 곧게 떨어진다 */
const TEE_HANG_FROM_Y = 132;
/** 1 = 가장 튀어나온 곳에서 수직으로, 0 = 몸에 붙음 */
const HANG_STIFFNESS = 0.8;
/** 어깨 높은 점에서 잰 기본 총장·소매 길이 (cm) */
const TEE_DEFAULT_LENGTH = 70;
const TEE_DEFAULT_SLEEVE = 21;
/** 소매가 어깨 관절보다 위에서 시작해 어깨를 덮도록 */
const SLEEVE_START_T = -4;
/** 소매산: 시작 고리는 몸판 어깨 안쪽에 숨기고 몇 cm 사이에 소매 굵기로 벌어지게 해서, 소매 위가 납작한 뚜껑처럼 보이지 않게 */
const SLEEVE_CAP_T = 3;
/** 소매는 팔보다 넉넉하고, 소매 끝으로 갈수록 살짝 벌어진다 */
const SLEEVE_EXTRA_EASE = 0.6;
const SLEEVE_EASE_RATIO = 0.6;
const SLEEVE_FLARE = 0.08;
/** 소매 바깥쪽(어깨 끝) 여유 (cm) */
const SLEEVE_OUTER_EASE = 0.8;

/** 팔 관절 구를 덮는 어깨 폭 */
function shoulderCapX(y: number): number {
  const dy = y - SHOULDER_JOINT.y;
  const r = SHOULDER_CAP_RADIUS;
  return Math.abs(dy) < r ? SHOULDER_JOINT.x + Math.sqrt(r * r - dy * dy) : 0;
}

/** 높이 y에서 팔 안쪽 면의 x. 소매 아래 맨팔을 몸판이 뚫고 나오지 않게 */
function armInnerX(y: number): number {
  const t = (SHOULDER_JOINT.y - y) / Math.cos(ARM_ANGLE);
  return SHOULDER_JOINT.x + t * Math.sin(ARM_ANGLE) - armAt(t).ru * Math.cos(ARM_ANGLE);
}

function buildTee(item: Item, image: TopImage): BufferGeometry {
  const ease = easeOf(item);
  const length = item.measurements?.length ?? TEE_DEFAULT_LENGTH;
  const hemY = Math.max(80, TEE_NECK_Y - 1 - length);
  const sleeveLength = item.measurements?.sleeve ?? TEE_DEFAULT_SLEEVE;
  const sleeveEndT = Math.max(8, sleeveLength - 4);
  const sleeveBottomY = SHOULDER_JOINT.y - sleeveEndT * Math.cos(ARM_ANGLE);

  const hangRx = hangingMax(TEE_HANG_FROM_Y, hemY - 2, (y) => bodyEnvelope(y).rx);
  const hangFront = hangingMax(TEE_HANG_FROM_Y, hemY - 2, (y) => {
    const body = bodyEnvelope(y);
    return body.cz + body.rz;
  });
  const hangBack = hangingMax(TEE_HANG_FROM_Y, hemY - 2, (y) => {
    const body = bodyEnvelope(y);
    return body.rz - body.cz;
  });
  const foldAmplitude = 0.5 + ease * 0.18;

  // 몸판: 밑단 → 목둘레
  const heights: number[] = [];
  for (let y = hemY; y < 136; y += 2) heights.push(y);
  heights.push(136, 138, 139.5, 141, 142.5, 144, 145.5, 146.8, TEE_NECK_Y);

  /** 앞이 파인 목둘레를 반영한 실제 높이 */
  const actualY = (i: number, angle: number) => {
    const base = heights[i] ?? hemY;
    const sin = Math.sin(angle);
    const drop = (sin > 0 ? NECK_FRONT_DROP : NECK_BACK_DROP) * sin * sin;
    return base - drop * clamp01((base - 140) / (TEE_NECK_Y - 140));
  };

  const pointAt = (i: number, angle: number): [number, number, number] => {
    const base = heights[i] ?? hemY;
    const y = actualY(i, angle);
    const body = bodyEnvelope(y);
    // 바지 허리가 있는 높이에서는 핏과 상관없이 바지보다 바깥에 (슬림 티 + 바지에서 바지가 비쳐 보이지 않게)
    const overPants =
      clamp01((PANTS_WAIST_Y + 18 - y) / 18) * (PANTS_HIP_MAX_EASE + TOP_OVER_PANTS);
    const bodyEase = Math.max(ease, overPants);
    const localEase =
      bodyEase + (NECK_EASE - bodyEase) * clamp01((base - 143) / (TEE_NECK_Y - 143));
    let rx: number;
    let front: number;
    let back: number;
    if (y < TEE_HANG_FROM_Y) {
      // 곧게 떨어지되, 몸 쪽으로 조금은 따라 들어간다 (천의 무게)
      rx = body.rx + (hangRx(y) - body.rx) * HANG_STIFFNESS + localEase;
      front = body.cz + body.rz + (hangFront(y) - body.cz - body.rz) * HANG_STIFFNESS + localEase;
      back = body.rz - body.cz + (hangBack(y) - body.rz + body.cz) * HANG_STIFFNESS + localEase;
    } else {
      rx = body.rx + localEase;
      if (base < 146) rx = Math.max(rx, shoulderCapX(y) + localEase * 0.3);
      front = body.cz + body.rz + localEase;
      back = body.rz - body.cz + localEase;
    }
    // 소매 아래 맨팔을 뚫지 않게 줄이되, 안에 입은 바지 허리보다는 바깥에 둔다
    if (y < sleeveBottomY + 2) {
      rx = Math.max(
        Math.min(rx, armInnerX(y) - 0.4),
        body.rx + PANTS_HIP_MAX_EASE + TOP_OVER_PANTS,
      );
    }
    // 주름은 바깥으로만 크게, 안쪽으로는 얕게 (안에 입은 바지를 파고들지 않게)
    const wave = foldWave(angle);
    const fold = foldAmplitude * clamp01((128 - y) / 34) * (wave > 0 ? wave : wave * 0.35);
    const sin = Math.sin(angle);
    return [Math.cos(angle) * (rx + fold), y, sin * ((sin >= 0 ? front : back) + fold)];
  };

  const bodyCenter = (image.bodyLeft + image.bodyRight) / 2;
  const bodyHalf = (image.bodyRight - image.bodyLeft) / 2;
  const neckCenter = (image.neckLeft + image.neckRight) / 2;
  const neckHalf = Math.max(1, (image.neckRight - image.neckLeft) / 2);
  /** 앞 목둘레 가장자리 행. 그 위(사진 속 안쪽 뒷목·라벨)는 앞판에 쓰지 않는다 */
  const frontNeckDrop = neckHalf * 2 * FRONT_NECK_DROP_RATIO;
  /** 열마다 옷의 윗선: 어깨는 경사를 따르고, 목 부분은 앞판이면 파인 목둘레 */
  const topEdge = (column: number, isFront: boolean) => {
    const edge = topAt(image, column);
    if (!isFront) return edge;
    const across = (column - neckCenter) / neckHalf;
    if (Math.abs(across) >= 1) return edge;
    return Math.max(edge, image.topRow + frontNeckDrop * (1 - across * across));
  };
  const lastRing = heights.length - 1;

  const parts = frontAndBack((arc, isFront) =>
    surface(heights.length, arc, pointAt, (_i, angle, point) => {
      const column = bodyCenter + Math.cos(angle) * bodyHalf;
      const edge = topEdge(column, isFront);
      // 이 둘레 위치의 맨 윗고리(목둘레·어깨선)부터 밑단까지를 사진의 윗선부터 밑단까지에 맞춘다
      const topY = actualY(lastRing, angle);
      const along = clamp01((topY - point[1]) / Math.max(1, topY - hemY));
      return atlasUv(column, edge + along * (image.hemRow - edge), image, isFront);
    }),
  );

  // 소매: 팔 축을 따라. 팔에 붙지 않고 어깨에서 원통으로 떨어지며 끝이 살짝 벌어진다.
  // 사진에서는 몸판 끝 → 소매 끝 열, 띠의 위(바깥쪽) → 아래(겨드랑이 쪽)
  const sleeveTs = [SLEEVE_START_T, -2, 0, 1.5, SLEEVE_CAP_T, 6, 10, 14, 18, 22, 26].filter(
    (t) => t < sleeveEndT,
  );
  sleeveTs.push(sleeveEndT);
  const sleeveEase = ease * SLEEVE_EASE_RATIO + SLEEVE_EXTRA_EASE;
  const sleeveBase = armAt(0);
  for (const side of [1, -1] as const) {
    const sleeveRings: Ring[] = sleeveTs.map((t) => {
      const arm = armAt(t);
      const flare = 1 + SLEEVE_FLARE * clamp01(t / sleeveEndT);
      const cap = clamp01((t - SLEEVE_START_T) / (SLEEVE_CAP_T - SLEEVE_START_T));
      const capEase = sleeveEase * cap;
      const capScale = 0.82 + 0.18 * cap;
      // 여유는 겨드랑이 쪽으로 몰고 바깥쪽(어깨선 연장)은 팔에 가깝게: 소매가 어깨 옆으로 툭 튀어나오지 않게
      const outerEase =
        SLEEVE_OUTER_EASE + (capEase - SLEEVE_OUTER_EASE) * clamp01(t / sleeveEndT) * 0.5;
      return {
        t,
        ru: Math.max(arm.ru, sleeveBase.ru) * flare * capScale + capEase,
        rw: Math.max(arm.rw, sleeveBase.rw) * flare * capScale + capEase,
        du: Math.min(0, outerEase - capEase),
      };
    });
    // 사진 오른쪽(+X 화면 오른쪽)이 마네킹 왼팔(side 1)
    const startColumn = side === 1 ? image.bodyRight : image.bodyLeft;
    const endColumn = side === 1 ? image.sleeveRightEnd : image.sleeveLeftEnd;
    const frame = armFrame(side);
    parts.push(
      ...frontAndBack((arc, isFront) =>
        loft(
          frame,
          sleeveRings,
          (i, angle) => {
            const t = sleeveTs[i] ?? 0;
            const along = (t - SLEEVE_START_T) / (sleeveEndT - SLEEVE_START_T);
            const column = startColumn + (endColumn - startColumn) * (0.15 + along * 0.85);
            const [top, bottom] = bandAt(image, column);
            const row = top + ((1 - Math.cos(angle)) / 2) * (bottom - top);
            return atlasUv(column, row, image, isFront);
          },
          arc,
        ),
      ),
    );
  }
  return finish(parts);
}

// ── 긴바지 ─────────────────────────────────────────────────

/** 허리선 (조금 내려 입는 미드라이즈) */
const PANTS_WAIST_Y = 104;
const PANTS_DEFAULT_LENGTH = 100;
/** 바지통이 종아리·발목에 달라붙지 않도록 최소 굵기 (cm) */
const PANTS_MIN_LEG_RADIUS: Record<FitTag, number> = { slim: 6.4, regular: 7.6, over: 9.4 };
/** 다리 가운데 x ≥ 반지름 × 이 값 (1 = 두 다리가 가운데 선에서 딱 닿음) */
/** 밑단이 내려갈 수 있는 가장 낮은 높이, 쌓이기 시작하는 높이(발목 위), 쌓이는 구간 최대 높이 (cm) */
const PANTS_FLOOR_Y = 2;
const PANTS_STACK_FROM_Y = 10;
const PANTS_STACK_MAX_HEIGHT = 16;
/** 쌓인 주름 하나의 높이, 밑단 앞이 발등에 얹혀 들리는 높이 (cm) */
const PANTS_STACK_PERIOD = 5.5;
const PANTS_HEM_LIFT = 2.5;
const LEG_INSEAM_SHARE = 0.96;
/** 허벅지 굵기에서 밑단까지 좁아지는 정도 (1 = 일자로 떨어짐) */
const PANTS_TAPER: Record<FitTag, number> = { slim: 0.72, regular: 0.86, over: 1 };

function buildPants(item: Item, image: BottomImage): BufferGeometry {
  const ease = easeOf(item);
  const length = item.measurements?.length ?? PANTS_DEFAULT_LENGTH;
  // 발목보다 긴 만큼은 발등에서 쌓인다. 밑단은 바닥 가까이까지만 내려간다
  const nominalHemY = PANTS_WAIST_Y - length;
  const hemY = Math.max(PANTS_FLOOR_Y, nominalHemY);
  const stackExcess = Math.max(0, PANTS_STACK_FROM_Y - nominalHemY);
  const stackTopY = hemY + Math.min(PANTS_STACK_MAX_HEIGHT, 3 + stackExcess * 1.5);
  const stackAmplitude = Math.min(0.9, 0.3 + stackExcess * 0.08);
  const imageHeight = Math.max(1, image.bottomRow - image.topRow);
  const riseRatio = (image.crotchRow - image.topRow) / imageHeight;
  const crotchY = Math.min(88, Math.max(78, PANTS_WAIST_Y - riseRatio * (PANTS_WAIST_Y - hemY)));

  // 높이 → 사진 행: 허리·가랑이·밑단 세 점을 잇는다
  const rowAt = (y: number) => {
    if (y >= crotchY) {
      return (
        image.topRow +
        ((PANTS_WAIST_Y - y) / (PANTS_WAIST_Y - crotchY)) * (image.crotchRow - image.topRow)
      );
    }
    return (
      image.crotchRow + ((crotchY - y) / (crotchY - hemY)) * (image.bottomRow - image.crotchRow)
    );
  };
  const rowIndex = (y: number) => Math.min(image.height - 1, Math.max(0, Math.round(rowAt(y))));

  // 엉덩이 판: 허리 → 가랑이 조금 아래
  // 고리는 아래 → 위 순서여야 법선이 바깥을 본다
  const hipHeights: number[] = [];
  for (let y = crotchY - 1; y < PANTS_WAIST_Y; y += 2) hipHeights.push(y);
  hipHeights.push(PANTS_WAIST_Y);
  const hipEase = Math.min(ease, PANTS_HIP_MAX_EASE);
  const hipRings: Ring[] = hipHeights.map((y) => {
    const body = bodyEnvelope(y);
    return { t: y, ru: body.rx + hipEase, rw: body.rz + hipEase, dw: body.cz };
  });

  // 사진 축척: 허리 너비(px) = 허리 둘레의 절반. 다리 통을 사진 실루엣대로 만든다 (와이드·배럴 등)
  const waist = bodyEnvelope(PANTS_WAIST_Y);
  const waistHalfGirth = (Math.PI * (waist.rx + waist.rz + hipEase * 2)) / 2;
  const [waistLeft, waistRight] = image.full[rowIndex(PANTS_WAIST_Y - 1)] ?? [0, image.width - 1];
  const pxPerCm = Math.max(1, waistRight - waistLeft) / waistHalfGirth;
  /** 펼친 다리 너비 = 다리 둘레의 절반 = π·반지름 */
  const photoLegRadius = (spans: [number, number][], y: number) => {
    const [left, right] = spans[rowIndex(y)] ?? [0, 0];
    return (right - left) / pxPerCm / Math.PI;
  };
  const parts = frontAndBack((arc, isFront) =>
    loft(
      { origin: new Vector3(), axis: UP, u: X, w: Z },
      hipRings,
      (i, angle) => {
        const y = hipHeights[i] ?? PANTS_WAIST_Y;
        const [left, right] = image.full[rowIndex(y)] ?? [0, image.width - 1];
        const column = (left + right) / 2 + (Math.cos(angle) * (right - left)) / 2;
        return atlasUv(column, rowAt(y), image, isFront);
      },
      arc,
    ),
  );

  // 두 다리: 엉덩이 판 안쪽에서 시작해 밑단까지. 허벅지에서 곧게 떨어지고(핏에 따라 좁아짐),
  // 밑단 근처는 발등에 쌓이며 잔주름이 진다
  const legHeights: number[] = [hemY];
  // 쌓이는 구간은 주름이 보이도록 촘촘히
  for (let y = hemY + 0.7; y < stackTopY; y += 0.7) legHeights.push(y);
  for (let y = Math.max(stackTopY, hemY + 3); y < 86; y += 3) legHeights.push(y);
  legHeights.push(86, 92);
  const minRadius = PANTS_MIN_LEG_RADIUS[item.fitTag ?? 'regular'];
  const taper = PANTS_TAPER[item.fitTag ?? 'regular'];
  const foldAmplitude = 0.3 + ease * 0.1;
  for (const side of [1, -1] as const) {
    const spans = side === 1 ? image.rightLeg : image.leftLeg;
    const photoWeightAt = (y: number) => clamp01((crotchY - 6 - y) / 14);
    const radiusAt = (y: number) => {
      const leg = legAt(y);
      // 가랑이 근처(상의 밑단이 덮는 곳)는 몸 기준, 그 아래로 갈수록 사진 실루엣을 따른다
      const photoWeight = photoWeightAt(y);
      const photo = photoLegRadius(spans, y) * photoWeight;
      return Math.max(minRadius, leg.rx + hipEase, photo);
    };
    const hang = hangingMax(crotchY, hemY - 2, radiusAt);
    const pointAt = (i: number, angle: number): [number, number, number] => {
      const baseY = legHeights[i] ?? hemY;
      const leg = legAt(baseY);
      // 밑단은 발등에 얹혀 앞이 조금 들리고 살짝 퍼진다
      const atHem = clamp01((hemY + 4 - baseY) / 4);
      const y = baseY + PANTS_HEM_LIFT * Math.max(0, Math.sin(angle)) * atHem;
      const radius = Math.max(radiusAt(baseY), hang(baseY) * taper) * (1 + 0.07 * atHem);
      const fold = foldAmplitude * clamp01((stackTopY + 14 - baseY) / 14) * foldWave(angle + side);
      // 쌓임: 아래위로 접히는 주름 (둘레 위치마다 조금씩 어긋나게)
      const inStack = clamp01((stackTopY - baseY) / 3);
      // 둘레 위치마다 위상·세기를 어긋나게 해 고르게 쌓인 프릴처럼 보이지 않게
      const phase = 2.2 * Math.sin(2 * angle + side) + 1.3 * Math.sin(3 * angle);
      const strength = 0.6 + 0.4 * Math.sin(2 * angle + 1 + side);
      const stack =
        stackAmplitude *
        inStack *
        strength *
        Math.sin(((baseY - hemY) / PANTS_STACK_PERIOD) * Math.PI * 2 + phase);
      const r = radius + fold + Math.max(-0.4, stack);
      // 통이 넓으면 두 다리가 가운데서 겹쳐 치마처럼 보인다. 다리 가운데를 바깥으로 밀어 안쪽 솔기가 맞닿게
      const center = Math.max(
        leg.x,
        leg.x + (radius * LEG_INSEAM_SHARE - leg.x) * photoWeightAt(y),
      );
      return [side * center + Math.cos(angle) * r, y, leg.cz + Math.sin(angle) * r * 0.94];
    };
    // 사진 오른쪽 다리가 마네킹 왼다리(side 1, +X)
    parts.push(
      ...frontAndBack((arc, isFront) =>
        surface(legHeights.length, arc, pointAt, (i, angle) => {
          const y = legHeights[i] ?? hemY;
          const [left, right] = spans[rowIndex(y)] ?? [0, image.width - 1];
          const column = (left + right) / 2 + (Math.cos(angle) * (right - left)) / 2;
          return atlasUv(column, rowAt(y), image, isFront);
        }),
      ),
    );
  }
  return finish(parts);
}

/** 누끼(여백을 잘라낸 캔버스)를 분석해 옷 형태를 만든다 */
export function buildGarmentMesh(
  kind: MeshKind,
  item: Item,
  cutout: HTMLCanvasElement,
): BufferGeometry {
  return kind === 'tee'
    ? buildTee(item, analyzeTop(cutout))
    : buildPants(item, analyzeBottom(cutout));
}
