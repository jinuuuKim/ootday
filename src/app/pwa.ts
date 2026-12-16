/**
 * 홈 화면 앱(PWA) 관련 판별·요청. 데이터가 이 기기에만 있으므로
 * 브라우저가 저장공간을 지우지 않게 하는 게 핵심이다 (M2.md 주의, D-020).
 */

/** 홈 화면 아이콘으로 실행 중인가 */
export function isStandalone(): boolean {
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  // iOS Safari 전용 속성 (표준 타입에 없음)
  return 'standalone' in navigator && navigator.standalone === true;
}

/** iPhone·iPad (iPadOS는 Mac처럼 보고하므로 터치 지원으로 가린다) */
export function isIos(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export type PersistState = 'persisted' | 'best-effort' | 'unsupported';

export async function getPersistState(): Promise<PersistState> {
  if (!navigator.storage?.persisted) return 'unsupported';
  return (await navigator.storage.persisted()) ? 'persisted' : 'best-effort';
}

/**
 * 저장공간 영구 보존 요청. 크롬은 홈 화면 설치·자주 쓰는 사이트면 허락하고,
 * iOS는 홈 화면에 추가된 앱에서만 의미가 있다. 실패해도 앱은 그대로 동작한다.
 */
export async function requestPersistentStorage(): Promise<PersistState> {
  try {
    const current = await getPersistState();
    if (current !== 'best-effort' || !navigator.storage?.persist) return current;
    return (await navigator.storage.persist()) ? 'persisted' : 'best-effort';
  } catch {
    return 'unsupported';
  }
}

const INSTALL_HINT_KEY = 'ootday.installHintDismissedAt';
/** 닫아도 이 기간이 지나면 다시 안내한다. 설치 안 하면 데이터가 지워질 수 있어서 */
const INSTALL_HINT_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

export function shouldShowInstallHint(): boolean {
  if (!isIos() || isStandalone()) return false;
  const dismissedAt = Number(localStorage.getItem(INSTALL_HINT_KEY) ?? 0);
  return Date.now() - dismissedAt > INSTALL_HINT_SNOOZE_MS;
}

export function dismissInstallHint(): void {
  localStorage.setItem(INSTALL_HINT_KEY, String(Date.now()));
}
