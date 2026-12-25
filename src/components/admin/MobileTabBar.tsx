import type { LucideIcon } from 'lucide-react';
import { Menu } from 'lucide-react';

export interface TabItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface MobileTabBarProps {
  items: TabItem[];
  currentView: string;
  moreLabel: string;
  label: string;
  onSelect: (id: string) => void;
  onMore: () => void;
}

/** Inner padding of the capsule; the sliding pill is sized against it. */
const BAR_PADDING_PX = 6;

/**
 * Phones: the four daily places one tap away, everything else under "More" (the menu).
 * A floating frosted capsule; a soft pill slides to the active tab (no heavy black block).
 */
export default function MobileTabBar({ items, currentView, moreLabel, label, onSelect, onMore }: MobileTabBarProps) {
  const tabs = [
    ...items.map((item) => ({ ...item, onPress: () => onSelect(item.id) })),
    { id: '__more', label: moreLabel, icon: Menu, onPress: onMore },
  ];
  const foundIndex = items.findIndex((item) => item.id === currentView);
  const activeIndex = foundIndex === -1 ? items.length : foundIndex;

  return (
    <nav
      aria-label={label}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 lg:hidden"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div
        className="pointer-events-auto relative mx-auto flex max-w-md items-stretch rounded-[28px] bg-white/75 shadow-[0_12px_32px_-12px_rgba(26,23,20,0.28),0_2px_6px_rgba(26,23,20,0.06)] ring-1 ring-stone-900/[0.07] backdrop-blur-2xl backdrop-saturate-150"
        style={{ padding: BAR_PADDING_PX }}
      >
        <span
          aria-hidden="true"
          className="absolute rounded-[22px] bg-stone-900/[0.07] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
          style={{
            top: BAR_PADDING_PX,
            bottom: BAR_PADDING_PX,
            left: BAR_PADDING_PX,
            width: `calc((100% - ${BAR_PADDING_PX * 2}px) / ${tabs.length})`,
            transform: `translateX(${activeIndex * 100}%)`,
          }}
        />
        {tabs.map(({ id, label: tabLabel, icon: Icon, onPress }, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={id}
              type="button"
              onClick={onPress}
              aria-current={isActive && id !== '__more' ? 'page' : undefined}
              className={`relative flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-stone-800 active:scale-[0.96] motion-reduce:active:scale-100 ${
                isActive ? 'font-semibold text-[#1A1714]' : 'font-medium text-stone-500'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
              <span className="max-w-full truncate px-1">{tabLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
