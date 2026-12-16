# CLAUDE.md — OOTDay 개발 가이드

> Claude Code가 세션 시작 시 읽는 파일. 여기 적힌 규칙은 추측보다 우선한다.

## 이 프로젝트가 뭔가

개인 옷장 관리 + 3D 마네킹 피팅 애플리케이션. **1인 사용, 비영리, 취미 프로젝트.**
상세 기획은 `docs/PLAN.md`.

## 세션 시작 시 읽을 것

| 상황 | 파일 |
|---|---|
| 항상 | 이 파일 + `docs/milestones/` 중 현재 마일스톤 |
| 코드 작성 전 | `docs/CONVENTIONS.md` |
| 데이터 다룰 때 | `docs/SCHEMA.md` |
| 마네킹/3D 작업 | `docs/MANNEQUIN.md` |
| 추천 로직 | `docs/RECOMMENDATION.md` |
| 에러 만났을 때 | `docs/TROUBLESHOOTING.md` (같은 문제 반복 방지) |
| "왜 이렇게 했지?" | `docs/DECISIONS.md` |

## 현재 상태

- **현재 마일스톤: M3 (3D 마네킹 뷰어 · 데칼 피팅)** ← 진행할 때마다 이 줄을 갱신할 것
- M0·M1·M2 완료. 배포: https://ootday.pages.dev (main 푸시 = 자동 배포). Tauri EXE는 백로그로 보류 (D-024)
- M3 시작 전: 3D 라이브러리(three, @react-three/fiber, drei) 설치 승인 받을 것 (절대 규칙 6)
- M2부터 작업 브랜치 사용 (`docs/CONVENTIONS.md` "브랜치")
- 개발 환경: Node 26 LTS (`engines` >=22.12). 명령: `npm run dev` / `typecheck` / `lint` / `format` / `build`

## 기술 스택 (확정)

| 영역 | 선택 |
|---|---|
| 언어 | TypeScript (strict) |
| 프레임워크 | React 18 + Vite |
| 상태관리 | Zustand |
| 스타일 | Tailwind CSS |
| 로컬 DB | Dexie.js (IndexedDB) — 이미지는 OPFS 파일, DB엔 키만 |
| 압축 | fflate (백업 ZIP 스트리밍) |
| 3D | Three.js + React Three Fiber + drei |
| 누끼 | `@imgly/background-removal` (브라우저 내 ONNX 실행) |
| 데스크톱 | Tauri 2 (Windows `.exe`) — 보류, 당분간 브라우저로 사용 (D-024) |
| 모바일 | PWA (iOS 홈화면 추가) |
| AI | Gemini API 무료 티어 |
| 배포 | Cloudflare Pages + GitHub Actions |

## 절대 규칙

1. **비용 0원.** 유료 서비스·유료 API·유료 에셋 도입 금지. 필요하면 먼저 물어볼 것.
2. **API 키를 코드에 넣지 않는다.** 사용자가 설정 화면에서 직접 입력 → IndexedDB 저장.
3. **외부 쇼핑몰에 HTTP 요청을 보내지 않는다.** 상품 정보는 사용자가 붙여넣은 텍스트만 파싱. 크롤링·스크래핑·가격 추적 전부 금지. (사유: `docs/DECISIONS.md`)
4. **개인 데이터(옷 사진, DB)를 커밋하지 않는다.** 공개 레포다.
5. **이미지를 DB에 BLOB으로 넣지 않는다.** 파일로 저장하고 DB엔 경로/키만.
6. **외부 라이브러리 추가 전 물어본다.** 번들 크기가 iOS PWA 성능에 직결된다.
7. **3D 에셋은 CC0만 사용한다.** SMPL, Mixamo 등 재배포 제약 있는 건 금지.
8. **커밋에 AI 흔적을 남기지 않는다.** 아래 "git 규칙" 참조. 예외 없음.
9. **AI 도구 설정 파일을 저장소에 올리지 않는다.** 단, `CLAUDE.md`(이 파일)는 개발 가이드로서 커밋한다. 아래 "git 규칙" 참조.

## git 규칙 (예외 없음)

### 1) 커밋·PR에 자동 생성 트레일러를 넣지 않는다

커밋 메시지와 PR 본문에 다음을 **어떤 형태로도** 포함하지 않는다.

- `Co-Authored-By: Claude ...` 같은 공동 작성자 트레일러
- `Generated with ...`, `🤖 ...` 류의 생성 표기
- `Claude-Session:` 트레일러, 세션 URL
- 커밋 메시지·PR 본문·브랜치명·PR 제목 어디에도 AI 도구 이름을 쓰지 않는다

커밋 메시지는 `docs/CONVENTIONS.md`의 Conventional Commits 형식만 쓴다. 트레일러는 붙이지 않는다.

### 2) 커밋 작성자는 항상 사용자 본인

`git commit` 전에 `git config user.name` / `user.email`이 본인 값인지 확인한다.
`--author` 옵션으로 다른 작성자를 지정하지 않는다.

### 3) 커밋 전 자체 검사

커밋 직전 메시지에 다음 문자열이 없는지 확인한다.

```
Co-Authored-By | Co-authored-by | Claude | claude | Generated with | 🤖 | Anthropic | Claude-Session
```

하나라도 있으면 커밋하지 말고 메시지를 다시 쓴다.

이 파일을 수정해 커밋할 때도 메시지에 파일명을 쓰지 않는다. `docs: 개발 가이드 갱신`처럼 쓴다.
(파일명에 걸려 푸시 전 검사가 실패하는 것을 막기 위해서다.)

### 4) 저장소에 올리는 것 / 올리지 않는 것

**이 파일(`CLAUDE.md`)은 커밋한다.** 프로젝트 개발 가이드이므로 버전 관리 대상이고,
`docs/` 문서에서 이 파일을 참조해도 된다. AI 도구 사용 사실을 문서에서 숨기지 않는다.

올리지 않는 것 (`.gitignore` 등재):

```
.claude/   .cursor/   .cursorrules   .aider*   .windsurfrules
AGENTS.md  .github/copilot-instructions.md  *.ai.md
/data/  *.db  .env  (개인 데이터·비밀값)
```

`.claude/` 에는 개인 설정이 들어가므로 계속 제외한다. 저장소에 공유해야 하는 스크립트는
`.claude/` 가 아니라 `scripts/` 아래 둔다.

### 5) 푸시 전 확인

`git push` 전에 아래를 실행해 AI 흔적이 없는지 확인한다.

```bash
git log origin/main..HEAD --format='%B%n%an <%ae>' | grep -n -i -E 'claude|anthropic|co-authored|generated with|🤖' && echo "AI 흔적 발견 - 푸시 중단" || echo "clean"
git diff --name-only origin/main..HEAD | grep -E '^(AGENTS\.md|\.claude/|\.cursor)' && echo "AI 설정 파일 포함됨 - 푸시 중단" || echo "clean"
```

하나라도 걸리면 푸시하지 말고 사용자에게 알린다.

## 최초 1회 설정 (clone 직후 수행)

### A) 커밋 서명 끄기

`~/.claude/settings.json` (프로젝트 폴더가 아니라 **사용자 홈**)에 아래를 넣는다.
개인 설정이므로 저장소가 아니라 홈에 둔다.

```json
{
  "attribution": { "commit": "", "pr": "", "sessionUrl": false },
  "includeGitInstructions": false
}
```

- `attribution.commit` / `attribution.pr` 을 빈 문자열로 두면 커밋 트레일러와 PR 하단 문구가 제거된다
- `attribution.sessionUrl: false` 는 `Claude-Session` 트레일러와 PR 본문의 세션 링크를 막는다
- `includeGitInstructions: false` 는 내장 커밋/PR 지침 자체를 끈다
- (구버전 호환) `"includeCoAuthoredBy": false` 도 함께 넣어둬도 무방하다

### B) commit-msg 훅 설치

`git init` 직후 1회 실행. `.git/hooks/` 는 git이 추적하지 않으므로 저장소에 올라가지 않는다.

```bash
cp scripts/git-hooks/commit-msg .git/hooks/commit-msg
chmod +x .git/hooks/commit-msg
```

설정 A가 어떤 이유로든 빠져도 훅이 커밋 단계에서 막는다. 이중 방어.

### C) 작성자 확인

```bash
git config user.name   # 본인 이름이어야 함
git config user.email  # 본인 이메일이어야 함
```

### D) .gitignore 동작 확인

```bash
git check-ignore -v .claude/ AGENTS.md data/ .env
```

전부 무시 대상으로 나와야 한다. `CLAUDE.md`는 커밋 대상이므로 `git check-ignore CLAUDE.md`는 아무것도 출력하지 않아야 한다.

## 하지 말 것

- 서버/백엔드 구축 (로컬 우선 설계다)
- 로그인·회원가입·멀티유저 (1인용이다)
- 테스트 코드 전면 도입 (취미 프로젝트. 핵심 로직만 선별적으로)
- 기능 확장 제안 후 바로 구현 — 백로그(`docs/BACKLOG.md`)에 적고 현재 마일스톤에 집중

## 작업 끝낼 때

1. 현재 마일스톤 파일의 **작업 로그**에 1~2줄 추가 (날짜 + 뭘 했는지)
2. 막혔다가 해결한 게 있으면 `docs/TROUBLESHOOTING.md`에 증상/원인/해결 3줄
3. 스키마 바꿨으면 `docs/SCHEMA.md` 갱신 + 변경 이력 추가
4. 설계 판단을 내렸으면 `docs/DECISIONS.md`에 기록
5. 마일스톤 완료 시 이 파일의 "현재 마일스톤" 줄 갱신
