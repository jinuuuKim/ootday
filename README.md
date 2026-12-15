# OOTDay

개인 옷장 관리 + 3D 마네킹 피팅 애플리케이션.

보유한 옷을 등록하고, 3D 마네킹에 조합해 입혀보고, 그날의 OOTD를 룩북에 기록한다.

## 이름

- 발음은 "옷데이" — 그날 입는 옷
- `OOTD` (Outfit Of The Day)를 그대로 채용
- `OOT | Day` 가운데를 기준으로 양쪽으로 읽으면 `TOO Day`

## 주요 기능

- 옷 등록 — 사진 + 배경 제거(누끼), 카테고리/브랜드/색상/실측
- 3D 마네킹 피팅 — 회전·확대·축소 가능한 뷰어에서 옷 조합
- 룩북 — 주 단위 캘린더로 그날 입은 옷 기록
- AI 추천 — 날씨 + 보유 의류 기반 데일리 룩 추천
- 옷장 분석 — 브랜드·색상·카테고리 분포, 착용 횟수
- 위시리스트 — 사기 전에 마네킹에 입혀보기

## 플랫폼

| 플랫폼 | 방식 |
|---|---|
| Windows | Tauri `.exe` |
| iOS / Android | PWA (홈 화면 추가) |
| 브라우저 | 웹 |

## 상태

M1 진행 중 — 옷 등록(사진·누끼·보정)·목록·상세·수정·백업까지 동작. 상세 문서는 [`docs/`](./docs) 참고.

## 개발

```bash
npm install
npm run dev        # http://localhost:5173
npm run lint
npm run typecheck
npm run build
```

Node 22.12 이상 필요.

## 성격

개인 사용 목적의 비영리 취미 프로젝트입니다. 상업적 이용 계획 없음.

## 라이선스

[GNU AGPL-3.0](./LICENSE). 배경 제거에 쓰는 [`@imgly/background-removal`](https://github.com/imgly/background-removal-js)이 AGPL-3.0이라 이 프로젝트도 같은 라이선스를 따릅니다.
