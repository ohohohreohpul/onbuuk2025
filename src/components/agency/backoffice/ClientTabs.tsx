import { useBackofficeText } from './useBackofficeText';

export type ClientTab = 'customer' | 'package' | 'invoices' | 'apps' | 'owner' | 'setup' | 'status';

const TABS: readonly { tab: ClientTab; label: 'tabCustomer' | 'tabPackage' | 'tabInvoices' | 'tabApps' | 'tabOwner' | 'tabSetup' | 'tabStatus' }[] = [
  { tab: 'customer', label: 'tabCustomer' },
  { tab: 'package', label: 'tabPackage' },
  { tab: 'invoices', label: 'tabInvoices' },
  { tab: 'apps', label: 'tabApps' },
  { tab: 'owner', label: 'tabOwner' },
  { tab: 'setup', label: 'tabSetup' },
  { tab: 'status', label: 'tabStatus' },
];

/** Pill tabs; scroll sideways on phones instead of wrapping. */
export default function ClientTabs({ active, onSelect }: { active: ClientTab; onSelect: (tab: ClientTab) => void }) {
  const { t } = useBackofficeText();
  return (
    <div role="tablist" aria-orientation="horizontal"
      className="-mx-6 flex gap-1.5 overflow-x-auto border-b border-stone-100 px-6 pb-3 [scrollbar-width:none]">
      {TABS.map(({ tab, label }) => {
        const isActive = tab === active;
        return (
          <button key={tab} type="button" role="tab" aria-selected={isActive} onClick={() => onSelect(tab)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1714] ${
              isActive ? 'bg-[#1A1714] text-white' : 'text-stone-600 hover:bg-stone-100 hover:text-[#1A1714]'
            }`}>
            {t[label]}
          </button>
        );
      })}
    </div>
  );
}
