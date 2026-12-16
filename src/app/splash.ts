// 앱을 새로 열 때(홈 화면 앱 첫 실행·세션 종료 후 재실행) index.html의 시작 화면을 보여주고 걷어낸다.

/** 너무 빨리 사라지면 깜빡임처럼 보이므로 이만큼은 보여준다 (페이지 로드 시작부터) */
const MIN_VISIBLE_MS = 1500;
/** index.html의 opacity 전환 시간보다 조금 길게 (transitionend가 안 오는 경우 대비) */
const FADE_MS = 550;

export function hideSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
  window.setTimeout(() => {
    splash.classList.add('is-hidden');
    window.setTimeout(() => splash.remove(), FADE_MS);
  }, wait);
}
