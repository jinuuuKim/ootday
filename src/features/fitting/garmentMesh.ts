import { BufferGeometry, Vector3 } from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FitTag, Item } from '@/shared/types/item';
import {
  analyzeBottom,
  analyzeTop,
  atlasUv,
  bandAt,
  type BottomImage,
  type TopImage,
} from './garmentImage';
import { LAYER_ORDER } from './garmentLayout';
import {
  ARM_ANGLE,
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
// 주름·늘어짐은 없다. 형태는 마네킹 몸 표(mannequinGeometry.ts)를 바깥으로 부풀려 만든다.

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

/** 엉덩이 아래에서는 다리가 몸통보다 바깥으로 나온다. 옷은 둘 중 넓은 쪽을 감싼다 */
function bodyEnvelope(y: number): { rx: number; rz: number; cz: number } {
  const torso = torsoAt(y);
  if (y > 97) return torso;
  const leg = legAt(y);
  const rx = Math.max(torso.rx, leg.x + leg.rx);
  // 두 다리 앞뒤 면까지 감싸려면 타원이 x = 다리 가운데에서도 다리 두께만큼 나와 있어야 한다
  const share = Math.min(0.95, leg.x / rx);
  const rz = Math.max(torso.rz, (leg.rz + Math.abs(leg.cz)) / Math.sqrt(1 - share * share));
  return { ...torso, rx, rz };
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
const TOP_OVER_PANTS = 1.2;

// ── 반팔 티셔츠 ─────────────────────────────────────────────

/** 목둘레 높이. 사진 맨 윗줄(목 뒤 칼라)이 여기 온다 */
const TEE_NECK_Y = 148;
/** 어깨 높은 점에서 잰 기본 총장·소매 길이 (cm) */
const TEE_DEFAULT_LENGTH = 70;
const TEE_DEFAULT_SLEEVE = 21;
/** 소매가 어깨 관절보다 위에서 시작해 어깨를 덮도록 */
const SLEEVE_START_T = -3;
/** 소매는 팔보다 더 넉넉하다 */
const SLEEVE_EXTRA_EASE = 0.4;
/** 어깨(삼각근)는 이미 굵어서 몸판만큼 부풀리면 퍼프 소매처럼 보인다 */
const SLEEVE_EASE_RATIO = 0.6;

/** 팔 관절 구(반지름 6.2)를 덮는 어깨 폭 */
function shoulderCapX(y: number): number {
  const dy = y - SHOULDER_JOINT.y;
  return Math.abs(dy) < 6.2 ? SHOULDER_JOINT.x + Math.sqrt(6.2 * 6.2 - dy * dy) : 0;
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

  // 몸판: 밑단 → 목둘레
  const heights: number[] = [];
  // 엉덩이 둘레는 굴곡이 커서 촘촘히 (안쪽 바지 고리 사이로 뚫고 나오지 않게)
  for (let y = hemY; y < 136; y += y < 100 ? 2 : 4) heights.push(y);
  heights.push(136, 138, 139.5, 141, 142.5, 144, 145.5, 146.8, TEE_NECK_Y);
  const rings: Ring[] = heights.map((y) => {
    const body = bodyEnvelope(y);
    let rx = Math.max(body.rx + ease, shoulderCapX(y) + ease * 0.3);
    let rz = body.rz + ease;
    if (y >= 146) {
      // 목둘레는 몸에 붙는다
      rx = body.rx + 1.6;
      rz = body.rz + 1.6;
    }
    // 소매 아래 맨팔을 뚫지 않게 줄이되, 안에 입은 바지 허리(최대 여유 PANTS_HIP_MAX_EASE)보다는 바깥에 둔다
    if (y < sleeveBottomY + 2) {
      rx = Math.max(
        Math.min(rx, armInnerX(y) - 0.4),
        body.rx + PANTS_HIP_MAX_EASE + TOP_OVER_PANTS,
      );
    }
    return { t: y, ru: rx, rw: rz, dw: body.cz };
  });

  const rowAt = (y: number) =>
    image.topRow + ((TEE_NECK_Y - y) / (TEE_NECK_Y - hemY)) * (image.hemRow - image.topRow);
  const bodyCenter = (image.bodyLeft + image.bodyRight) / 2;
  const bodyHalf = (image.bodyRight - image.bodyLeft) / 2;
  const bodyFrame = { origin: new Vector3(), axis: UP, u: X, w: Z };

  const parts = frontAndBack((arc, isFront) =>
    loft(
      bodyFrame,
      rings,
      (i, angle) => {
        const y = heights[i] ?? hemY;
        return atlasUv(bodyCenter + Math.cos(angle) * bodyHalf, rowAt(y), image, isFront);
      },
      arc,
    ),
  );

  // 소매: 팔 축을 따라. 사진에서는 몸판 끝 → 소매 끝 열, 띠의 위(바깥쪽) → 아래(겨드랑이 쪽)
  for (const side of [1, -1] as const) {
    const sleeveTs = [SLEEVE_START_T, 0, 4, 8, 12, 16, 20, 24, 28].filter((t) => t < sleeveEndT);
    sleeveTs.push(sleeveEndT);
    const sleeveRings: Ring[] = sleeveTs.map((t) => {
      const arm = armAt(t);
      return {
        t,
        ru: arm.ru + ease * SLEEVE_EASE_RATIO + SLEEVE_EXTRA_EASE,
        rw: arm.rw + ease * SLEEVE_EASE_RATIO + SLEEVE_EXTRA_EASE,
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
const PANTS_MIN_LEG_RADIUS: Record<FitTag, number> = { slim: 6.8, regular: 8.2, over: 10 };

function buildPants(item: Item, image: BottomImage): BufferGeometry {
  const ease = easeOf(item);
  const length = item.measurements?.length ?? PANTS_DEFAULT_LENGTH;
  const hemY = Math.max(3, PANTS_WAIST_Y - length);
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

  // 두 다리: 엉덩이 판 안쪽에서 시작해 밑단까지
  const legHeights: number[] = [hemY];
  for (let y = hemY + 6; y < 86; y += 6) legHeights.push(y);
  legHeights.push(86, 92);
  const minRadius = PANTS_MIN_LEG_RADIUS[item.fitTag ?? 'regular'];
  for (const side of [1, -1] as const) {
    const spans = side === 1 ? image.rightLeg : image.leftLeg;
    const legRings: Ring[] = legHeights.map((y) => {
      const leg = legAt(y);
      // 가랑이 근처는 엉덩이 판 안에 머물도록 몸 기준, 그 아래로 갈수록 사진 실루엣을 따른다
      const photoWeight = Math.min(1, Math.max(0, (crotchY - 2 - y) / 8));
      const photo = photoLegRadius(spans, y) * photoWeight;
      return {
        t: y,
        ru: Math.max(minRadius, leg.rx + Math.min(ease, PANTS_HIP_MAX_EASE), photo),
        rw: Math.max(minRadius, leg.rz + Math.min(ease, PANTS_HIP_MAX_EASE), photo * 0.92),
        du: side * leg.x,
        dw: leg.cz,
      };
    });
    // 사진 오른쪽 다리가 마네킹 왼다리(side 1, +X)
    parts.push(
      ...frontAndBack((arc, isFront) =>
        loft(
          { origin: new Vector3(), axis: UP, u: X, w: Z },
          legRings,
          (i, angle) => {
            const y = legHeights[i] ?? hemY;
            const [left, right] = spans[rowIndex(y)] ?? [0, image.width - 1];
            const column = (left + right) / 2 + (Math.cos(angle) * (right - left)) / 2;
            return atlasUv(column, rowAt(y), image, isFront);
          },
          arc,
        ),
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
