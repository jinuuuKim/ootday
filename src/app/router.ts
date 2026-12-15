import { useSyncExternalStore } from 'react';

/**
 * 해시 라우터 (#/items/abc). 화면이 몇 개 안 되고, PWA·정적 호스팅에서 서버 설정 없이
 * 새로고침이 되므로 라우터 라이브러리를 들이지 않는다.
 */
export type Route =
  | { name: 'items' }
  | { name: 'itemNew' }
  /** isJustCreated: 등록 직후 들어온 상세 화면. 하단에 "확인"(옷장으로) 버튼을 띄운다 */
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
  }
  return { name: 'items' };
}

export function routeToHash(route: Route): string {
  switch (route.name) {
    case 'items':
      return '#/items';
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
