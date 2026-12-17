import { PlaneGeometry } from 'three';
import type { GarmentPlacement } from './garmentLayout';

/** 판을 몸 둘레로 휘는 정도 (cm). 작을수록 많이 휜다. 정면에서는 거의 평평하게 보이는 정도 */
const BEND_RADIUS = 80;

/**
 * 옷 사진을 붙일 판 (3A, D-025). 몸 앞에 세우고 양옆을 살짝 뒤로 휘어서,
 * 정면에서는 사진 그대로 보이고 조금 돌리면 몸을 감싼 느낌이 나게 한다.
 */
export function buildGarmentGeometry(placement: GarmentPlacement): PlaneGeometry {
  const geometry = new PlaneGeometry(placement.width, placement.height, 24, 4);
  const position = geometry.attributes.position;
  if (!position) return geometry;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    position.setXYZ(
      i,
      placement.centerX + x,
      placement.centerY + position.getY(i),
      placement.frontZ - (x * x) / (2 * BEND_RADIUS),
    );
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
