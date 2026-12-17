import { BufferGeometry, Float32BufferAttribute, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 코드로 만드는 마네킹 몸 (D-025). 얼굴 없는 백화점 마네킹 형태.
// 좌표계는 MANNEQUIN.md §3 그대로: 1 unit = 1cm, 원점 = 발바닥 중앙, +Y 위, +Z 정면, +X 마네킹 왼쪽.
// 몸통·팔·다리·발을 "타원 단면 고리"를 이어 붙여(loft) 만들고 하나의 geometry로 합친다.
// 수치는 175cm 기준 체형. M4에서 키·몸무게로 이 수치를 바꿔 체형을 변형한다.

/** 고리 하나의 둘레 점 개수 */
export const SEGMENTS = 32;

export type Ring = {
  /** 축 방향 위치 (cm) */
  t: number;
  /** 고리의 가로(u 방향)·세로(w 방향) 반지름 */
  ru: number;
  rw: number;
  /** 축에서 벗어난 정도 (u·w 방향, cm). 엉덩이를 뒤로, 가슴을 앞으로 등 */
  du?: number;
  dw?: number;
};

export type LoftFrame = {
  origin: Vector3;
  /** 축 방향 (t가 커지는 쪽) */
  axis: Vector3;
  /** 고리 평면의 두 축 */
  u: Vector3;
  w: Vector3;
};

/** 고리 i의 각도 angle(0 = +u, π/2 = +w) 점의 텍스처 좌표. 옷 형태가 사진을 부위별로 입힐 때 쓴다 */
export type UvAt = (ringIndex: number, angle: number) => [number, number];

/** 고리들을 이어 붙인 관. 고리 순서대로 옆면을 만들고, 법선이 바깥을 보도록 감는 방향을 맞춘다 */
export function loft(
  frame: LoftFrame,
  rings: Ring[],
  uvAt?: UvAt,
  /** 둘레 중 만들 구간 [시작각, 끝각]. 옷은 앞판·뒤판을 따로 만들어 텍스처 이음매를 끊는다 */
  arc: [number, number] = [0, Math.PI * 2],
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const point = new Vector3();
  rings.forEach((ring, i) => {
    for (let j = 0; j <= SEGMENTS; j++) {
      const angle = arc[0] + (j / SEGMENTS) * (arc[1] - arc[0]);
      point
        .copy(frame.origin)
        .addScaledVector(frame.axis, ring.t)
        .addScaledVector(frame.u, (ring.du ?? 0) + ring.ru * Math.cos(angle))
        .addScaledVector(frame.w, (ring.dw ?? 0) + ring.rw * Math.sin(angle));
      positions.push(point.x, point.y, point.z);
      const [u, v] = uvAt ? uvAt(i, angle) : [j / SEGMENTS, i / (rings.length - 1)];
      uvs.push(u, v);
    }
  });

  // u × w 가 축과 같은 방향이면 이 순서로 감아야 법선이 바깥을 본다
  const isRightHanded = new Vector3().crossVectors(frame.u, frame.w).dot(frame.axis) > 0;
  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < SEGMENTS; j++) {
      const a = i * (SEGMENTS + 1) + j;
      const b = a + SEGMENTS + 1;
      if (isRightHanded) indices.push(a, a + 1, b, b, a + 1, b + 1);
      else indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export const UP = new Vector3(0, 1, 0);
export const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
export const Z = new Vector3(0, 0, 1);

/** 몸통 + 목 + 머리. 세로 축(y)을 따라 [y, 가로 반지름, 앞뒤 반지름, 앞뒤 치우침] */
/**
 * 몸 둘레 배율. 아래 표는 보통 체형(175cm) 수치이고, 마네킹은 평균보다 조금 마른 체형으로 쓴다.
 * M4에서 몸무게는 이 배율(가로·앞뒤), 키는 세로 배율로 바꿔 비율을 유지한 채 커지게 한다.
 */
export const GIRTH = 0.9;
/** 머리·목(이 높이 이상)은 둘레 배율을 적용하지 않는다 */
const HEAD_FROM_Y = 149;

const BASE_TORSO: [number, number, number, number][] = [
  [80, 13.5, 10, 0],
  [86, 16.5, 11.5, -0.5],
  [92, 17.5, 12, -1],
  [97, 17.5, 11.5, -1], // hip
  [102, 15.8, 10.5, -0.3],
  [107, 14.3, 9.8, 0], // waist
  [113, 14.8, 10, 0.3],
  [120, 15.8, 10.6, 0.6],
  [126, 16.8, 11, 0.8],
  [130, 17.2, 11.2, 1], // chest
  [136, 17.6, 10.6, 0.6],
  [140, 18, 9.6, 0],
  [143, 17, 8.5, -0.5], // shoulder
  [146, 13, 7.5, -0.5],
  [149, 7.5, 6.2, 0],
  [151, 5.6, 5.6, 0.3],
  [156, 5.3, 5.5, 0.5],
  [159, 5.6, 6.2, 0.8],
  [162, 6.6, 7.8, 1.3],
  [166, 7.6, 9.2, 0.6],
  [170, 7.8, 9.4, 0.2],
  [172, 7.2, 8.8, 0.1],
  [174, 5.2, 6.4, 0],
  [175, 0.01, 0.01, 0], // crown
];
export const TORSO: [number, number, number, number][] = BASE_TORSO.map(([y, rx, rz, cz]) =>
  y >= HEAD_FROM_Y ? [y, rx, rz, cz] : [y, rx * GIRTH, rz * GIRTH, cz * GIRTH],
);

/** 팔: 어깨 관절에서 아래로. [축 거리, 굵기(옆), 굵기(앞뒤)] */
const BASE_ARM: [number, number, number][] = [
  [-3, 4.5, 4.5],
  [0, 5.6, 5.4],
  [6, 5.3, 5.2],
  [16, 4.8, 4.7],
  [28, 4.0, 4.0], // elbow
  [32, 4.3, 4.3],
  [42, 3.7, 3.5],
  [54, 2.9, 2.4], // wrist
  [57, 3.4, 1.9],
  [66, 3.8, 1.7],
  [72, 2.6, 1.3],
  [75, 0.01, 0.01],
];
export const ARM: [number, number, number][] = BASE_ARM.map(([t, ru, rw]) => [
  t,
  ru * GIRTH,
  rw * GIRTH,
]);
/** 팔을 몸에서 벌린 각도 (A자 자세). 소매가 몸통에 묻히지 않게 */
export const ARM_ANGLE = (14 * Math.PI) / 180;
export const SHOULDER_JOINT = { x: 18.5 * GIRTH, y: 139, z: -0.5 };
export const SHOULDER_CAP_RADIUS = 6.2 * GIRTH;

/** 다리: [y, 가운데 x, 굵기(옆), 굵기(앞뒤), 앞뒤 치우침] */
const BASE_LEG: [number, number, number, number, number][] = [
  [90, 9.0, 9.5, 10.5, -0.5],
  [84, 9.2, 9.2, 10, -0.3],
  [74, 9.3, 8.2, 8.8, 0],
  [62, 9.2, 6.8, 7.2, 0.3],
  [52, 9.0, 5.4, 5.6, 0.6],
  [50, 9.0, 5.2, 5.4, 0.6], // knee
  [46, 8.9, 5.2, 5.4, 0.3],
  [38, 8.8, 5.6, 6.0, -0.8], // calf
  [28, 8.7, 4.6, 4.8, -0.4],
  [16, 8.6, 3.4, 3.6, 0],
  [9, 8.6, 3.0, 3.2, 0], // ankle
  [5, 8.6, 3.2, 3.6, 0],
];
export const LEG: [number, number, number, number, number][] = BASE_LEG.map(
  ([y, x, rx, rz, cz]) => [y, x * GIRTH, rx * GIRTH, rz * GIRTH, cz * GIRTH],
);

/** 발: 뒤꿈치에서 발끝으로(+z). [z, 폭 반지름, 높이 반지름, 높이 중심] */
const FOOT: [number, number, number, number][] = [
  [-4.5, 0.01, 0.01, 3],
  [-4, 2.6, 2.8, 3.2],
  [-2, 3.3, 3.6, 3.8],
  [2, 3.8, 3.6, 3.6],
  [8, 4.3, 2.6, 2.6],
  [14, 4.4, 1.8, 1.8],
  [18, 3.4, 1.3, 1.3],
  [19.5, 0.01, 0.01, 1.2],
];
const FOOT_X = 8.8 * GIRTH;

function buildTorso(): BufferGeometry {
  return loft(
    { origin: new Vector3(0, 0, 0), axis: UP, u: X, w: Z },
    TORSO.map(([y, rx, rz, cz]) => ({ t: y, ru: rx, rw: rz, dw: cz })),
  );
}

/** 팔 축 좌표계. u는 바깥(몸에서 먼 쪽)·약간 위, w는 정면. side 1 = 마네킹 왼팔(+X) */
export function armFrame(side: 1 | -1): LoftFrame {
  return {
    origin: new Vector3(side * SHOULDER_JOINT.x, SHOULDER_JOINT.y, SHOULDER_JOINT.z),
    axis: new Vector3(side * Math.sin(ARM_ANGLE), -Math.cos(ARM_ANGLE), 0),
    u: new Vector3(Math.cos(ARM_ANGLE) * side, Math.sin(ARM_ANGLE), 0),
    w: Z,
  };
}

function buildArm(side: 1 | -1): BufferGeometry {
  return loft(
    armFrame(side),
    ARM.map(([t, ru, rw]) => ({ t, ru, rw })),
  );
}

function buildLeg(side: 1 | -1): BufferGeometry {
  return loft(
    { origin: new Vector3(0, 0, 0), axis: UP, u: X, w: Z },
    // y가 줄어드는 순서라 축(위)과 반대로 진행한다. 고리 순서를 뒤집어 축 방향과 맞춘다
    [...LEG]
      .reverse()
      .map(([y, x, rx, rz, cz]) => ({ t: y, ru: rx, rw: rz, du: side * x, dw: cz })),
  );
}

function buildFoot(side: 1 | -1): BufferGeometry {
  return loft(
    { origin: new Vector3(side * FOOT_X, 0, 0), axis: Z, u: X, w: Y },
    FOOT.map(([z, rx, ry, cy]) => ({ t: z, ru: rx, rw: ry, dw: cy })),
  );
}

function buildShoulderCap(side: 1 | -1): BufferGeometry {
  const sphere = new SphereGeometry(SHOULDER_CAP_RADIUS, 24, 16);
  sphere.translate(side * SHOULDER_JOINT.x, SHOULDER_JOINT.y, SHOULDER_JOINT.z);
  return sphere;
}

/** 마네킹 몸 전체를 하나의 geometry로 (그리기 호출 1번) */
export function buildMannequinGeometry(): BufferGeometry {
  const parts = [
    buildTorso(),
    buildArm(1),
    buildArm(-1),
    buildShoulderCap(1),
    buildShoulderCap(-1),
    buildLeg(1),
    buildLeg(-1),
    buildFoot(1),
    buildFoot(-1),
  ];
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  if (!merged) throw new Error('마네킹 형상을 만들지 못했습니다. 새로고침 후 다시 시도하세요.');
  return merged;
}

/** 표에서 key 위치의 값을 선형 보간 (표 범위 밖은 끝값). 표는 key 오름차순이 아니어도 된다 */
function interpolateRow<T extends number[]>(table: T[], key: number): T {
  const rows = [...table].sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (!first || !last) throw new Error('빈 표');
  if (key <= (first[0] ?? 0)) return first;
  if (key >= (last[0] ?? 0)) return last;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    if (!a || !b) continue;
    const ka = a[0] ?? 0;
    const kb = b[0] ?? 0;
    if (key >= ka && key <= kb) {
      const t = (key - ka) / (kb - ka || 1);
      return a.map((value, index) => value + ((b[index] ?? value) - value) * t) as T;
    }
  }
  return last;
}

/** 높이 y에서 몸통 단면 (가로 반지름, 앞뒤 반지름, 앞뒤 치우침) */
export function torsoAt(y: number): { rx: number; rz: number; cz: number } {
  const [, rx = 0, rz = 0, cz = 0] = interpolateRow(TORSO, y);
  return { rx, rz, cz };
}

/** 팔 축 거리 t에서 팔 굵기 */
export function armAt(t: number): { ru: number; rw: number } {
  const [, ru = 0, rw = 0] = interpolateRow(ARM, t);
  return { ru, rw };
}

/** 높이 y에서 다리 단면 (가운데 x는 양수 = 왼다리 기준) */
export function legAt(y: number): { x: number; rx: number; rz: number; cz: number } {
  const [, x = 0, rx = 0, rz = 0, cz = 0] = interpolateRow(LEG, y);
  return { x, rx, rz, cz };
}
