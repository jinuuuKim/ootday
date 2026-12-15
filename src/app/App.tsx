import { useEffect } from 'react';
import { ItemCreatePage } from '@/features/items/ItemCreatePage';
import { ItemDetailPage } from '@/features/items/ItemDetailPage';
import { ItemEditPage } from '@/features/items/ItemEditPage';
import { ItemListPage } from '@/features/items/ItemListPage';
import { useItemStore } from '@/features/items/itemStore';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { useRoute, type Route } from './router';
import { TabBar } from './TabBar';

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'items':
      return <ItemListPage />;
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

/** 목록·설정에서만 탭바를 보인다. 등록·수정 중 실수로 이탈하지 않고, 상세의 하단 버튼을 가리지 않게 */
const ROUTES_WITH_TABS: Route['name'][] = ['items', 'settings'];

export function App() {
  const route = useRoute();
  const loadItems = useItemStore((state) => state.load);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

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

/** 같은 화면이라도 대상 id가 바뀌면 상태를 새로 시작한다 */
function routeKey(route: Route): string {
  return 'id' in route ? `${route.name}:${route.id}` : route.name;
}
