import { lazy, Suspense, useEffect } from 'react';
import { ItemCreatePage } from '@/features/items/ItemCreatePage';
import { ItemDetailPage } from '@/features/items/ItemDetailPage';
import { ItemEditPage } from '@/features/items/ItemEditPage';
import { ItemListPage } from '@/features/items/ItemListPage';
import { useItemStore } from '@/features/items/itemStore';
import { upgradeThumbnails } from '@/features/items/thumbnailUpgrade';
import { LookbookMonthPage } from '@/features/lookbook/LookbookMonthPage';
import { LookbookWeekPage } from '@/features/lookbook/LookbookWeekPage';
import { OutfitEditPage } from '@/features/lookbook/OutfitEditPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { requestPersistentStorage } from './pwa';
import { useRoute, type Route } from './router';
import { TabBar } from './TabBar';

// three.js(수백 KB)는 마네킹 화면을 열 때만 받는다
const FittingPage = lazy(async () => ({
  default: (await import('@/features/fitting/FittingPage')).FittingPage,
}));

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'lookbook':
      return <LookbookWeekPage day={route.day} />;
    case 'lookbookMonth':
      return <LookbookMonthPage month={route.month} />;
    case 'outfitEdit':
      return <OutfitEditPage date={route.date} />;
    case 'outfitFitting':
      return (
        <Suspense
          fallback={<p className="p-8 text-center text-sm text-ink-muted">마네킹 준비 중…</p>}
        >
          <FittingPage date={route.date} />
        </Suspense>
      );
    case 'items':
      return <ItemListPage />;
    case 'itemArchive':
      return <ItemListPage status={route.status} />;
    case 'itemNew':
      return <ItemCreatePage />;
    case 'itemDetail':
      return <ItemDetailPage id={route.id} isJustCreated={route.isJustCreated ?? false} />;
    case 'itemEdit':
      return <ItemEditPage id={route.id} />;
    case 'settings':
      return <SettingsPage />;
  }
}

/** 탭 첫 화면(룩북 주간·월간, 옷장, 설정)에서만 탭바를 보인다. 등록·수정 중 실수로 이탈하지 않고, 상세의 하단 버튼을 가리지 않게 */
const ROUTES_WITH_TABS: Route['name'][] = ['lookbook', 'lookbookMonth', 'items', 'settings'];

export function App() {
  const route = useRoute();
  const loadItems = useItemStore((state) => state.load);

  useEffect(() => {
    const start = async () => {
      await loadItems();
      // 썸네일 방식이 바뀌었으면 한 번 다시 만들고 목록을 새로 읽는다
      if (await upgradeThumbnails()) await loadItems();
    };
    void start();
  }, [loadItems]);

  // 브라우저가 저장공간 부족 시 데이터를 지우지 않도록 요청 (D-020)
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  // 화면이 바뀌면 맨 위에서 시작한다 (긴 등록 폼에서 넘어오면 상세가 중간부터 보이는 문제)
  const screenKey = routeKey(route);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screenKey]);

  return (
    <div className="min-h-dvh">
      <Screen key={screenKey} route={route} />
      {ROUTES_WITH_TABS.includes(route.name) && <TabBar current={route} />}
    </div>
  );
}

/**
 * 같은 화면이라도 대상(옷 id·날짜·위시/처분)이 바뀌면 상태를 새로 시작한다.
 * 룩북 주간에서 날짜만 바꾸는 건 같은 화면으로 본다 (스크롤 유지)
 */
function routeKey(route: Route): string {
  switch (route.name) {
    case 'itemDetail':
    case 'itemEdit':
      return `${route.name}:${route.id}`;
    case 'outfitEdit':
    case 'outfitFitting':
      return `${route.name}:${route.date}`;
    case 'itemArchive':
      return `${route.name}:${route.status}`;
    case 'lookbook':
    case 'lookbookMonth':
    case 'items':
    case 'itemNew':
    case 'settings':
      return route.name;
  }
}
