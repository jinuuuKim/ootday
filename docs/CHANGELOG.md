# 변경 이력

형식: [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/) / [유의적 버전](https://semver.org/lang/ko/)

## [Unreleased]

### Added
- 기획안 v2 및 문서 체계 작성 (2026-12-14)
- git 커밋 정책 및 commit-msg 훅 추가 (2026-12-14)
- CLAUDE.md 커밋 결정(D-010), 훅을 `scripts/git-hooks/` 로 이동 (2026-12-14)
- Tauri 스캐폴딩을 M0에서 M2로 이동 (D-011, 2026-12-14)
- 브랜치 규칙 추가: M1까지 main 직접, M2부터 작업 브랜치 (2026-12-14)
- 프로젝트 셋업: Vite 8, React 18.3, TypeScript 6.0, Tailwind 4, ESLint 10, Prettier, Dexie 4 (2026-12-14)
- 루트 정리: Prettier 설정을 package.json으로 통합, CHANGELOG를 docs/로 이동 (2026-12-15)
- 라이선스 AGPL-3.0 적용 (D-014) (2026-12-15)
- 옷 등록·목록·상세·수정·삭제, 누끼(단색 배경 빠른 처리 + AI) · 브러시 보정, 백업 내보내기/가져오기 (2026-12-15)

### Changed
- 세부 종류를 카테고리별 목록에서 고르도록 변경, 옷장 목록에 세부 종류 필터 추가 (D-018) (2026-12-15)
- UI 테마를 밝은 웜톤으로 변경: 오로라 그라데이션 배경, 유리 카드, 피치빛 유리 버튼, 피치 유리 선택 상태, Pretendard 글꼴 (D-016) (2026-12-15)
