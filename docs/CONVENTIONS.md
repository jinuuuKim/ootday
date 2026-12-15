# 코딩 컨벤션

> 세션이 바뀌어도 코드가 한 사람이 쓴 것처럼 보이게 하는 게 목적이다.
> 에이전트가 짠 코드의 최대 약점이 일관성이므로, 애매하면 여기 적힌 쪽을 따른다.

## 폴더 구조

```
src/
├─ app/                    앱 셸, 라우팅, 전역 프로바이더
├─ features/               기능 단위 (이게 1차 분류)
│  ├─ items/               옷 등록·목록·수정
│  ├─ fitting/             3D 마네킹 피팅
│  ├─ lookbook/            주 캘린더·착용 기록
│  ├─ recommend/           추천 엔진
│  ├─ dashboard/           옷장 분석
│  ├─ wishlist/
│  ├─ import/              붙여넣기 파싱
│  ├─ backup/              내보내기·가져오기 (ZIP)
│  └─ settings/            설정 화면
├─ shared/
│  ├─ ui/                  버튼·모달 등 범용 컴포넌트
│  ├─ hooks/
│  ├─ lib/                 순수 유틸 (날짜, 색상, 이미지)
│  └─ types/               전역 타입
└─ data/
   ├─ db.ts                Dexie 인스턴스
   ├─ repositories/        ItemRepository 등 인터페이스 + 구현
   ├─ blobs.ts             이미지 파일 저장소 (OPFS, DB엔 키만)
   └─ tempFiles.ts         백업 ZIP 같은 큰 임시 파일 (OPFS)
```

**원칙: 기능별(feature) 분류가 1차, 종류별(components/hooks) 분류가 2차.**
`components/` 밑에 전부 몰아넣지 않는다.
feature 안에서 하위 주제가 커지면 폴더로 묶는다 (예: `features/items/cutout/`).

화면 이동은 `app/router.ts`의 해시 라우터(`#/items/…`)를 쓴다. 라우터 라이브러리는 들이지 않는다.

## 네이밍

| 대상 | 규칙 | 예 |
|---|---|---|
| 컴포넌트 파일 | PascalCase | `ItemCard.tsx` |
| 그 외 파일 | camelCase | `useItemList.ts`, `colorUtils.ts` |
| 폴더 | kebab-case | `features/lookbook/` |
| 타입·인터페이스 | PascalCase, 접두사 없음 | `Item` (O), `IItem` (X) |
| 상수 | SCREAMING_SNAKE | `MAX_IMAGE_SIZE` |
| 불리언 | `is`/`has`/`can` 접두 | `isLoading`, `hasCutout` |
| 이벤트 핸들러 | `handle` 접두 | `handleSubmit` |
| props 콜백 | `on` 접두 | `onSelect` |

## TypeScript

- `strict: true`. `any` 금지 — 정말 필요하면 `unknown` 후 narrowing
- 타입은 `type`, 확장이 필요한 객체 형태만 `interface`
- 외부 데이터(파싱 결과, API 응답)는 **반드시 런타임 검증 후 타입 단언.** `as`로 넘기지 않는다
- 유니온 분기는 `switch` + `never` 체크로 누락 방지
- `enum`·`namespace`·생성자 parameter property(`constructor(private x)`) 금지. tsconfig `erasableSyntaxOnly` 가 막는다. enum 대신 문자열 유니온
- import 경로는 `@/` 별칭(= `src/`)을 쓴다. 같은 폴더 안은 상대경로 허용

## React

- 함수 컴포넌트 + 훅만. 클래스 금지
- 한 파일에 컴포넌트 하나. 작은 하위 컴포넌트만 같은 파일 허용
- 로직은 커스텀 훅으로 분리. 컴포넌트는 렌더링에 집중
- **상태 위치 규칙**: 한 컴포넌트에서만 쓰면 `useState`, 두 개 이상 화면이 공유하면 Zustand 스토어. 중간은 없다
- `useEffect`로 파생 상태를 만들지 않는다. 계산으로 해결

## 상태관리 (Zustand)

- 스토어는 feature 단위로 분리. 전역 단일 스토어 금지
- 스토어에는 **상태와 액션만.** 컴포넌트 참조·DOM 금지
- DB 접근은 스토어가 아니라 repository를 거친다

## 데이터 접근

```ts
// O — 인터페이스를 통해
const items = await itemRepository.findAll();

// X — Dexie 직접 호출
const items = await db.items.toArray();
```

repository를 우회하면 나중에 DB 교체가 불가능해진다. (`DECISIONS.md` D-005)

## 스타일 (Tailwind)

- 유틸리티 클래스 인라인. CSS 파일은 전역 리셋·폰트만
- 반복되는 조합은 컴포넌트로 추출. `@apply` 남용 금지
- 색상은 `src/index.css` `@theme` 의 토큰만 사용 (`bg-canvas`, `text-ink`, `border-line` …). 기본 팔레트는 비워뒀으므로 `red-500` 같은 클래스는 생성되지 않는다
- 카드는 `glass rounded-3xl` (`CARD_CLASS`, 배경색 + 테두리), 주요 버튼은 `Button` 의 primary(`glass-accent`), 선택 상태(탭·칩·세그먼트)는 `glass-tint text-accent-ink`. 새 화면도 이것들로 맞춘다 (D-016)
- 간격·폰트 크기는 Tailwind 기본 스케일 사용. 임의값(`w-[137px]`) 지양
- **모바일 우선.** 기본 스타일이 모바일, `sm:` 이상이 데스크톱

## 3D (React Three Fiber)

- 씬 구성은 선언적으로. `useFrame` 안에서 상태 변경 금지
- 메쉬·텍스처는 반드시 `dispose`. 메모리 누수가 iOS에서 바로 크래시로 이어진다
- 로딩은 `Suspense` + 스켈레톤
- 좌표·단위 규칙은 `MANNEQUIN.md`를 따른다

## 비동기·에러

- `async/await`만. `.then()` 체이닝 금지
- 사용자에게 보이는 작업(누끼, 파싱, 추천)은 **로딩/실패 상태를 반드시 UI로 표현**
- 에러 메시지는 한국어, 사용자가 다음에 뭘 할지 알 수 있게

## 커밋

```
feat(items): 옷 등록 폼 추가
fix(fitting): 앵커 좌표 스케일 오류 수정
docs(schema): warmth 필드 추가
chore: Dexie 4.0 업그레이드
```

타입: `feat` `fix` `docs` `refactor` `chore` `perf`
스코프: feature 폴더명

## 브랜치

| 시기 | 규칙 |
|---|---|
| M0~M1 (배포 전) | `main`에 직접 커밋한다. 커밋을 작게 쪼개고, 문제가 생기면 `git revert`로 되돌린다. |
| M2 이후 (자동 배포 연결 후) | `main` = 실사용 중인 앱. **`main`에 직접 커밋하지 않고** 작업 브랜치에서 작업한 뒤 병합한다. |

작업 브랜치 이름은 커밋 타입에 맞춘다.

```
feat/lookbook-week
fix/anchor-scale
docs/schema-warmth
refactor/item-repository
chore/deps-update
```

- 소문자 kebab-case. 하나의 브랜치 = 하나의 기능·수정.
- 짧게 쓰고 버린다. 병합 후 로컬·원격 브랜치 모두 삭제.
- 병합 전 Cloudflare Pages 미리보기 URL(브랜치 푸시 시 자동 생성)로 아이폰에서 동작 확인.
- 병합은 `--no-ff` 없이 fast-forward 또는 squash. 히스토리는 직선으로 유지한다.
- `develop` 같은 상시 브랜치는 두지 않는다 (1인 프로젝트에 Git Flow는 과하다).

## 주석

- **무엇을 하는지는 코드로, 왜 그렇게 했는지만 주석으로.**
- 비자명한 판단에는 `DECISIONS.md` 참조 링크를 남긴다
- TODO는 `// TODO(M5): ...` 형태로 마일스톤 명시
