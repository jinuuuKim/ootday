import { navigate, type Route } from './router';

const TABS: { label: string; icon: string; route: Route; matches: Route['name'][] }[] = [
  {
    label: '옷장',
    icon: '👕',
    route: { name: 'items' },
    matches: ['items', 'itemNew', 'itemDetail', 'itemEdit'],
  },
  // TODO(M2): 룩북 탭
  { label: '설정', icon: '⚙️', route: { name: 'settings' }, matches: ['settings'] },
];

export function TabBar({ current }: { current: Route }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-md">
        {TABS.map((tab) => {
          const isActive = tab.matches.includes(current.name);
          return (
            <li key={tab.label} className="flex-1">
              <button
                type="button"
                onClick={() => navigate(tab.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-14 w-full flex-col items-center justify-center gap-0.5 text-xs ${
                  isActive ? 'text-ink' : 'text-ink-subtle'
                }`}
              >
                <span className="text-lg">{tab.icon}</span>
                {tab.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
