# 트러블슈팅 로그

> **양식 고정: 증상 / 원인 / 해결 3줄.** 서술형으로 쓰면 나중에 검색이 안 된다.
> 같은 문제를 두 번 겪지 않는 게 목적이다. 세션 시작 시 이 파일을 먼저 훑을 것.

## 작성 예시

```
### [M3] 마네킹 회전 시 옷이 따라 돌지 않음
- 증상: OrbitControls로 카메라를 돌리면 몸체만 회전하고 데칼이 화면에 고정됨
- 원인: 데칼을 scene 직속 자식으로 붙여서 몸체 그룹의 transform을 상속받지 않음
- 해결: 데칼 메쉬를 마네킹 그룹의 자식으로 이동
```

---

## 로그

### [M0] npm install 시 Vite 8 · ESLint 10 설치 불가
- 증상: 최신 vite, @vitejs/plugin-react, eslint 가 engines 조건(node ^20.19 || >=22.12) 불충족
- 원인: 로컬 Node 20.17 (Node 20은 2026-04 지원 종료)
- 해결: Node 26 LTS 설치. package.json `engines.node` 에 ">=22.12.0" 명시

### [M1] tsc 오류: fflate Uint8Array를 Blob·FileSystemWritableFileStream에 못 넘김
- 증상: `Uint8Array<ArrayBufferLike>` is not assignable to `BlobPart` / `FileSystemWriteChunkType` (TS2345)
- 원인: TS 5.7+ typed array 제네릭화. 버퍼가 SharedArrayBuffer일 수도 있는 타입이라 ArrayBuffer 전용 API에 안 맞음
- 해결: `shared/lib/bytes.ts`의 `toArrayBufferView()`로 감싼다 (ArrayBuffer면 복사 없이 같은 메모리, 아니면 복사). `as` 단언 금지

### [M2] 시작 시 한 번 도는 이전 작업(썸네일 다시 만들기)이 고아 파일을 남김
- 증상: 썸네일 업그레이드 후 OPFS에 아무 옷도 가리키지 않는 PNG가 옷 수만큼 남음 (개발 서버에서만)
- 원인: 개발 모드 StrictMode가 useEffect를 두 번 실행 → 두 번의 업그레이드가 동시에 돌아 늦게 끝난 쪽이 이긴 키만 DB에 남음
- 해결: 모듈 변수에 실행 중인 Promise를 담아 한 페이지에서 한 번만 실행 (`thumbnailUpgrade.ts`). 시작 시 한 번 도는 비동기 작업은 같은 방식으로 막을 것

### [M2] 나란히 놓은 버튼 중 넓은 쪽이 화면 밖으로 나감
- 증상: 데일리룩 수정 하단의 "저장" 버튼이 오른쪽 화면 밖까지 늘어남 (아이폰)
- 원인: 줄바꿈 방지로 Button 기본 클래스에 `shrink-0`을 넣었는데, `w-full`(isFullWidth) 버튼과 다른 버튼을 한 줄에 두면 100% + 옆 버튼 폭이 되어 넘침
- 해결: 기본 클래스에서 `shrink-0` 제거(`whitespace-nowrap`만 유지). 나란한 버튼은 좁은 쪽 `shrink-0`, 넓은 쪽 `min-w-0 flex-1`로 둔다

### [M2] 브러시로 한 번 톡 찍으면 칠해지지 않음
- 증상: 누끼 보정에서 끌지 않고 탭만 하면 아무 변화 없음 (되돌리기 칸만 생김)
- 원인: canvas에서 시작점과 끝점이 같은 선(moveTo = lineTo)은 lineCap이 round여도 그려지지 않음
- 해결: 두 점이 같으면 `arc` + `fill`로 원을 칠한다 (`CutoutEditor.tsx` paint)

### [M3] "정면" 버튼을 누르면 마네킹이 화면 위로 올라감
- 증상: 돌린 뒤 정면 버튼을 누르면 정면은 보지만 마네킹이 화면 위쪽으로 밀려 발만 아래 남음
- 원인: `OrbitControls.reset()`은 컨트롤을 만들 때 저장한 상태로 돌아가는데, 그때 시선(target)이 아직 원점(발밑)이었다. 회전 관성(damping)도 남아 조금 더 돌았다
- 해결: reset 대신 기본 카메라 위치·시선을 직접 넣고, damping을 잠깐 끈 채 update해 관성을 비움

### [M3] 아이폰 홈 화면 앱에서 새 배포가 안 보임
- 증상: 푸시·배포 후에도 아이폰 앱에 예전 화면이 나옴 (안내 문구도 예전 그대로)
- 원인: PWA(autoUpdate)는 새 서비스워커를 받아 두고 다음 실행 때 바꾼다. 앱 전환기에 남아 있으면 계속 예전 버전
- 해결: 앱 전환기에서 위로 밀어 완전히 닫고 다시 연다 (한 번에 안 바뀌면 한 번 더)
