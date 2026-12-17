import { useSyncExternalStore } from 'react';
import { isIsoDate, isIsoMonth } from '@/shared/lib/date';
import type { Status } from '@/shared/types/item';

/**
 * 해시 라우터 (#/items/abc). 화면이 몇 개 안 되고, PWA·정적 호스팅에서 서버 설정 없이
 * 새로고침이 되므로 라우터 라이브러리를 들이지 않는다.
 */
export type Route =
  /** 홈(데일리룩 주간). day: 선택한 날 — 그 날이 속한 주를 보여준다 (없으면 오늘) */
  | { name: 'lookbook'; day?: string }
  | { name: 'lookbookMonth'; month?: string }
  | { name: 'outfitEdit'; date: string }
  /** 그날 코디를 마네킹에 입혀 보기 (M3) */
  | { name: 'outfitFitting'; date: string }
  | { name: 'items' }
  /** 위시리스트·처분 (D-017: 옷장 헤더 메뉴의 세부 화면) */
  | { name: 'itemArchive'; status: Exclude<Status, 'owned'> }
  | { name: 'itemNew' }
  /** isJustCreated: 등록 직후 들어온 상세 화면. 삭제 자리에 "확인"(옷장으로) 버튼을 띄운다 */
  | { name: 'itemDetail'; id: string; isJustCreated?: boolean }
  | { name: 'itemEdit'; id: string }
  | { name: 'settings' };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [section, id, action] = parts;

  if (section === 'settings') return { name: 'settings' };
  if (section === 'items') {
    if (id === 'new') return { name: 'itemNew' };
    if (id && action === 'edit') return { name: 'itemEdit', id };
    if (id && action === 'created') return { name: 'itemDetail', id, isJustCreated: true };
    if (id) return { name: 'itemDetail', id };
    return { name: 'items' };
  }
  if (section === 'wishlist') return { name: 'itemArchive', status: 'wishlist' };
  if (section === 'disposed') return { name: 'itemArchive', status: 'disposed' };
  if (section === 'month')
    return { name: 'lookbookMonth', month: id && isIsoMonth(id) ? id : undefined };
  if (section === 'day' && id && isIsoDate(id)) {
    if (action === 'edit') return { name: 'outfitEdit', date: id };
    if (action === 'fit') return { name: 'outfitFitting', date: id };
    return { name: 'lookbook', day: id };
  }
  // 빈 해시·모르는 주소는 홈(룩북)으로
  return { name: 'lookbook' };
}

export function routeToHash(route: Route): string {
  switch (route.name) {
    case 'lookbook':
      return route.day ? `#/day/${route.day}` : '#/';
    case 'lookbookMonth':
      return route.month ? `#/month/${route.month}` : '#/month';
    case 'outfitEdit':
      return `#/day/${route.date}/edit`;
    case 'outfitFitting':
      return `#/day/${route.date}/fit`;
    case 'items':
      return '#/items';
    case 'itemArchive':
      return `#/${route.status}`;
    case 'itemNew':
      return '#/items/new';
    case 'itemDetail':
      return `#/items/${encodeURIComponent(route.id)}${route.isJustCreated ? '/created' : ''}`;
    case 'itemEdit':
      return `#/items/${encodeURIComponent(route.id)}/edit`;
    case 'settings':
      return '#/settings';
  }
}

export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  const hash = routeToHash(route);
  if (options.replace) {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = hash;
  }
}

/** 이전 화면이 앱 안이면 뒤로, 아니면(바로 들어온 경우) 대체 경로로 */
export function goBack(fallback: Route): void {
  if (history.length > 1) {
    history.back();
  } else {
    navigate(fallback, { replace: true });
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getHash(): string {
  return window.location.hash;
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash);
  return parseHash(hash);
}
