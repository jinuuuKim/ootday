import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ElementRef,
} from 'react';
import { DoubleSide, type BufferGeometry, type Texture } from 'three';
import type { Item } from '@/shared/types/item';
import { buildGarmentGeometry } from './garmentGeometry';
import { buildAtlasTexture } from './garmentImage';
import { LAYER_ORDER, placeGarment } from './garmentLayout';
import { buildGarmentMesh, meshKindOf } from './garmentMesh';
import { loadGarmentCutout, planeTexture } from './garmentTexture';
import { buildMannequinGeometry } from './mannequinGeometry';

/** MANNEQUIN.md §3 카메라 기본값. 발끝까지 여유 있게 들어오도록 조금 뒤에서 본다 */
const CAMERA_POSITION: [number, number, number] = [0, 95, 290];
const CAMERA_TARGET: [number, number, number] = [0, 88, 0];
/** 3A는 판이라 많이 돌리면 납작한 게 드러난다. 판으로 올린 옷이 있을 때만 좌우 회전을 ±35°로 묶는다 (D-025) */
const MAX_AZIMUTH = (35 * Math.PI) / 180;
const BODY_COLOR = '#efe4d8';

export type MannequinSceneHandle = { resetView: () => void };

function Mannequin() {
  const geometry = useMemo(() => buildMannequinGeometry(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={BODY_COLOR} roughness={0.62} metalness={0} />
    </mesh>
  );
}

type LoadedGarment = {
  texture: Texture;
  geometry: BufferGeometry;
  /** true = 몸을 감싸는 3B 형태, false = 3A 판 */
  isWorn: boolean;
};

async function loadGarment(item: Item): Promise<LoadedGarment | null> {
  const cutout = await loadGarmentCutout(item);
  if (!cutout) return null;
  const kind = meshKindOf(item);
  if (kind) {
    return {
      texture: buildAtlasTexture(cutout),
      geometry: buildGarmentMesh(kind, item, cutout),
      isWorn: true,
    };
  }
  const plane = planeTexture(cutout);
  return {
    texture: plane.texture,
    geometry: buildGarmentGeometry(placeGarment(item, plane.aspect)),
    isWorn: false,
  };
}

function Garment({ item }: { item: Item }) {
  const [loaded, setLoaded] = useState<LoadedGarment | null>(null);

  useEffect(() => {
    let isCancelled = false;
    let created: LoadedGarment | null = null;
    const load = async () => {
      created = await loadGarment(item);
      if (isCancelled) disposeGarment(created);
      else setLoaded(created);
    };
    void load();
    return () => {
      isCancelled = true;
      // 화면을 떠나거나 옷이 바뀌면 GPU 메모리에서 내린다 (MANNEQUIN.md §9)
      disposeGarment(created);
    };
  }, [item]);

  if (!loaded) return null;
  const layer = LAYER_ORDER[item.category];
  if (loaded.isWorn) {
    return (
      <mesh geometry={loaded.geometry} renderOrder={layer}>
        {/* 몸을 감싸는 형태라 빛을 받아야 입체가 보인다. 안쪽(목둘레·밑단)도 보이게 양면 */}
        <meshStandardMaterial
          map={loaded.texture}
          roughness={0.9}
          metalness={0}
          side={DoubleSide}
        />
      </mesh>
    );
  }
  return (
    <mesh geometry={loaded.geometry} renderOrder={layer}>
      {/* 사진에 이미 빛이 담겨 있으므로 조명을 다시 입히지 않는다 (흰 옷이 회색으로 보이는 문제) */}
      <meshBasicMaterial
        map={loaded.texture}
        transparent
        alphaTest={0.04}
        side={DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}

function disposeGarment(garment: LoadedGarment | null) {
  garment?.texture.dispose();
  garment?.geometry.dispose();
}

type MannequinSceneProps = { items: Item[] };

/** 마네킹 + 옷. 필요할 때만 다시 그린다 (frameloop="demand", 배터리 절약) */
export const MannequinScene = forwardRef<MannequinSceneHandle, MannequinSceneProps>(
  function MannequinScene({ items }, ref) {
    const hasPlane = items.some((item) => item.imageCutout && !meshKindOf(item));
    const azimuthLimit = hasPlane ? MAX_AZIMUTH : Infinity;
    const controls = useRef<ElementRef<typeof OrbitControls>>(null);
    useImperativeHandle(
      ref,
      () => ({
        // controls.reset()은 처음 만들 때 저장한 상태(시선 = 원점, 발밑)로 돌아가 마네킹이 화면 위로 올라간다.
        // 기본 카메라 위치·시선을 직접 다시 넣는다
        resetView: () => {
          const current = controls.current;
          if (!current) return;
          // 손을 뗀 뒤 남은 회전 관성(damping)이 정면으로 돌린 뒤에도 조금 더 돌리지 않게 비운다
          const hadDamping = current.enableDamping;
          current.enableDamping = false;
          current.update();
          current.object.position.set(...CAMERA_POSITION);
          current.target.set(...CAMERA_TARGET);
          current.update();
          current.enableDamping = hadDamping;
        },
      }),
      [],
    );

    return (
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ position: CAMERA_POSITION, fov: 40, near: 10, far: 1000 }}
        gl={{ antialias: true, alpha: true }}
      >
        <hemisphereLight args={['#fff8f0', '#d9c6b5', 1.4]} />
        <directionalLight position={[80, 220, 200]} intensity={1.6} />
        <directionalLight position={[-120, 120, -80]} intensity={0.5} />
        <Mannequin />
        {/* 발밑 그림자: 바닥에 서 있는 느낌. 한 번만 그려 둔다 (frameloop demand) */}
        <ContactShadows
          position={[0, 0.1, 0]}
          scale={140}
          blur={2.6}
          far={40}
          opacity={0.35}
          frames={1}
        />
        {items.map((item) => (
          <Garment key={item.id} item={item} />
        ))}
        <OrbitControls
          ref={controls}
          target={CAMERA_TARGET}
          enablePan={false}
          minDistance={110}
          maxDistance={420}
          minAzimuthAngle={-azimuthLimit}
          maxAzimuthAngle={azimuthLimit}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={(Math.PI * 2) / 3}
          makeDefault
        />
      </Canvas>
    );
  },
);
