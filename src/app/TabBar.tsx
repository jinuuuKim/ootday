import { navigate, type Route } from './router';

const TABS: { label: string; icon: string; route: Route; matches: Route['name'][] }[] = [
  {
    label: '룩북',
    icon: '📅',
    route: { name: 'lookbook' },
    matches: ['lookbook', 'lookbookMonth', 'outfitEdit'],
  },
  {
    label: '옷장',
    icon: '👕',
    route: { name: 'items' },
    matches: ['items', 'itemArchive', 'itemNew', 'itemDetail', 'itemEdit'],
  },
  { label: '설정', icon: '⚙️', route: { name: 'settings' }, matches: ['settings'] },
];

/** 화면 아래에 떠 있는 유리 질감 탭바 */
export function TabBar({ current }: { current: Route }) {
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <ul className="glass pointer-events-auto flex gap-1 rounded-full p-1.5 shadow-lift">
        {TABS.map((tab) => {
          const isActive = tab.matches.includes(current.name);
          return (
            <li key={tab.label}>
              <button
                type="button"
                onClick={() => navigate(tab.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-semibold transition duration-200 ${
                  isActive
                    ? 'glass-tint text-accent-ink'
                    : 'border border-transparent text-ink-muted active:bg-accent-soft'
                }`}
              >
                <span aria-hidden>{tab.icon}</span>
                {tab.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
