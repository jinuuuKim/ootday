# 데이터 모델

> 변경 시 이 파일을 먼저 갱신하고, 하단 변경 이력에 기록할 것.

## 원칙

- 이미지는 **DB에 BLOB으로 넣지 않는다.** 파일/Blob store에 저장하고 DB엔 키만.
- `category`와 `anchor`는 **M1부터 반드시 포함.** 나중에 추가하면 등록된 옷 전부를 다시 손봐야 한다.
- 필드는 장식이 아니라 기능의 전제조건이다. 각 필드가 어떤 기능을 가능하게 하는지 아래 표 참조.

## 필드 ↔ 기능 매핑

| 필드 | 이게 없으면 |
|---|---|
| `category` | 마네킹 레이어 순서를 결정할 수 없음 → 피팅 불가 |
| `anchor` | 모든 옷이 같은 위치·크기로 올라감 → 피팅 무의미 |
| `warmth` | 날씨 기반 추천 불가 (영하에 반팔 추천) |
| `colorPrimary` | 색 조합 추천, 대시보드 색 분포 불가 |
| `fitTag` | 실루엣 밸런스 추천 불가 (오버+오버 조합) |
| `brand` | 대시보드 브랜드 점유율 불가 |
| `price` + `purchaseDate` | 오늘의 룩 가격, cost-per-wear 불가 |
| `measurements` | 핏 판정 불가 |
| `status` | 보유/위시리스트/처분 구분 불가 |

---

## Item

```ts
type Category = 'outer' | 'top' | 'bottom' | 'shoes' | 'acc';
type FitTag   = 'over' | 'regular' | 'slim';
type Status   = 'owned' | 'wishlist' | 'disposed';
type Storage  = 'closet' | 'box';

interface Measurements {
  shoulder?: number;  // cm, 어깨 단면
  chest?: number;     // cm, 가슴 단면
  length?: number;    // cm, 총장
  sleeve?: number;    // cm, 소매
  waist?: number;     // cm, 하의
  thigh?: number;     // cm, 하의
}

interface Item {
  id: string;
  name: string;

  category: Category;          // 필수 — 레이어 순서
  subcategory?: string;        // 세부 종류 id (itemLabels.ts SUBCATEGORY_OPTIONS). 예: 'blouson', 'knit'. 레이어링 예외·메쉬 선택용

  brand?: string;
  colorPrimary: string;        // 색상 팔레트 id (shared/lib/color.ts). 예: 'navy'
  colorSecondary?: string;
  fitTag?: FitTag;
  warmth: 1 | 2 | 3 | 4 | 5;   // 보온도. 계절 태그보다 날씨 매칭이 쉬움

  price?: number;
  purchaseDate?: string;       // ISO date
  purchaseFrom?: string;       // 무신사 / 중고 / 보세 …
  sourceUrl?: string;          // 참고용 저장만. 자동 조회에 사용하지 않음

  measurements?: Measurements;

  imageOriginal: string;       // 이미지 저장소(OPFS) 키. JPEG, 장변 1600px
  imageCutout?: string;        // 누끼 PNG 키. 원본과 같은 크기·정렬 (여백 안 자름 → 재보정 가능)
  thumbnail?: string;          // 목록용 사전 생성 썸네일

  anchor: Anchor;              // MANNEQUIN.md 참조

  status: Status;
  storage: Storage;

  createdAt: string;
  updatedAt: string;
}
```

## Outfit

```ts
interface Outfit {
  id: string;
  date?: string;               // ISO date. null이면 저장만 한 조합
  itemIds: string[];
  source: 'manual' | 'ai';
  weatherSnapshot?: {          // 나중에 추천 품질 평가에 사용
    tempMin: number;
    tempMax: number;
    precip: number;
  };
  memo?: string;
  thumbnail?: string;          // 마네킹 합성 결과 캐시
  createdAt: string;
}
```

## WearLog

Outfit에서 파생 가능하지만, 착용 횟수 쿼리 성능을 위해 분리한다.

```ts
interface WearLog {
  id: string;
  itemId: string;
  date: string;                // ISO date
  outfitId: string;
}
```

## BodyProfile

```ts
interface BodyProfile {
  height: number;              // cm — 마네킹 Y축 스케일
  weight: number;              // kg — 마네킹 모프 타겟 보간
  measurements?: {             // 핏 판정용. 마네킹에는 반영하지 않음
    shoulder?: number;
    chest?: number;
    waist?: number;
  };
}
```

## Settings

```ts
interface Settings {
  geminiApiKey?: string;       // 사용자가 직접 입력. 코드에 하드코딩 금지
  cooldownDays: number;        // 기본 1 (전날만 제외)
  weatherLocation?: { nx: number; ny: number };  // 기상청 격자 좌표
  recommendationProvider: 'rule' | 'gemini';
}
```

---

## 변경 이력

| 날짜 | 변경 | 사유 |
|---|---|---|
| 2026-12-14 | 초안 작성 | 기획안 v2 확정 |
| 2026-12-14 | `src/data/db.ts` Dexie 스키마 v1 구현. 인덱스: items(category, status, brand, updatedAt) · outfits(date) · wearLogs(itemId, date, outfitId, [itemId+date]). bodyProfile·settings는 키 `me` 단일 레코드 | M0 셋업 |
| 2026-12-15 | `subcategory`는 자유 입력 대신 카테고리별 목록의 id 저장 (목록에 없는 예전 값은 그대로 표시). DB 버전 변화 없음 | 목록 세부 필터. 이름이 바뀌어도 데이터 유지 (D-018) |
| 2026-12-15 | `colorPrimary`·`colorSecondary`는 hex 대신 팔레트 id 저장 확정. `imageCutout`은 원본과 같은 크기로 저장. 이미지 키 형식 `<uuid>.jpg` · `<uuid>.png` (DB 버전 변화 없음) | M1. 사진마다 hex가 달라 필터·추천에서 묶을 수 없음. 누끼 재보정 시 원본과 정렬 필요 |
| 2026-12-16 | `Outfit`은 날짜당 하나로 운용 (저장 시 같은 날짜 덮어쓰기, 옷을 다 빼면 삭제). `WearLog`는 Outfit 저장·삭제와 같은 트랜잭션에서 다시 만든다. 옷 삭제 시 코디에서 그 옷을 빼고 빈 코디는 삭제. DB 버전 변화 없음 | M2 룩북 (D-019) |
