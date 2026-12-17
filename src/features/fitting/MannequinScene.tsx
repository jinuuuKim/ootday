import { OrbitControls } from '@react-three/drei';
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
import { DoubleSide, type BufferGeometry } from 'three';
import type { Item } from '@/shared/types/item';
import { buildGarmentGeometry } from './garmentGeometry';
import { placeGarment } from './garmentLayout';
import { loadGarmentTexture, type GarmentTexture } from './garmentTexture';
import { buildMannequinGeometry } from './mannequinGeometry';

/** MANNEQUIN.md §3 카메라 기본값. 발끝까지 여유 있게 들어오도록 조금 뒤에서 본다 */
const CAMERA_POSITION: [number, number, number] = [0, 95, 290];
const CAMERA_TARGET: [number, number, number] = [0, 88, 0];
/** 3A는 판이라 많이 돌리면 납작한 게 드러난다. 좌우 회전을 ±35°로 묶는다 (D-025) */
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

function Garment({ item }: { item: Item }) {
  const [loaded, setLoaded] = useState<GarmentTexture | null>(null);

  useEffect(() => {
    let isCancelled = false;
    let created: GarmentTexture | null = null;
    const load = async () => {
      created = await loadGarmentTexture(item);
      if (isCancelled) created?.texture.dispose();
      else setLoaded(created);
    };
    void load();
    return () => {
      isCancelled = true;
      // 화면을 떠나거나 옷이 바뀌면 GPU 메모리에서 내린다 (MANNEQUIN.md §9)
      created?.texture.dispose();
    };
  }, [item]);

  const geometry = useMemo<BufferGeometry | null>(
    () => (loaded ? buildGarmentGeometry(placeGarment(item, loaded.aspect)) : null),
    [item, loaded],
  );
  useEffect(() => () => geometry?.dispose(), [geometry]);

  if (!loaded || !geometry) return null;
  const layer = placeGarment(item, loaded.aspect).layer;
  return (
    <mesh geometry={geometry} renderOrder={layer}>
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

type MannequinSceneProps = { items: Item[] };

/** 마네킹 + 옷. 필요할 때만 다시 그린다 (frameloop="demand", 배터리 절약) */
export const MannequinScene = forwardRef<MannequinSceneHandle, MannequinSceneProps>(
  function MannequinScene({ items }, ref) {
    const controls = useRef<ElementRef<typeof OrbitControls>>(null);
    useImperativeHandle(ref, () => ({ resetView: () => controls.current?.reset() }), []);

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
        {items.map((item) => (
          <Garment key={item.id} item={item} />
        ))}
        <OrbitControls
          ref={controls}
          target={CAMERA_TARGET}
          enablePan={false}
          minDistance={110}
          maxDistance={420}
          minAzimuthAngle={-MAX_AZIMUTH}
          maxAzimuthAngle={MAX_AZIMUTH}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={(Math.PI * 2) / 3}
          makeDefault
        />
      </Canvas>
    );
  },
);
