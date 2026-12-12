import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, CalendarDays, FileText, type LucideIcon } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import type { AppKey } from '../../lib/suite/apps';
import { useSuiteApps } from '../../lib/suite/useSuiteApps';
import { APP_LAUNCHER_TEXT } from './appLauncherText';

const APP_ICONS: Record<AppKey, LucideIcon> = {
  booking: CalendarDays,
  invoices: FileText,
  'client-portal': Building2,
};

/** Fewer apps than this: nothing to switch between, so no launcher. */
const MIN_APPS_FOR_LAUNCHER = 2;
/** Space between the button and the panel, in px. */
const PANEL_GAP = 8;

type PanelPosition = { top: number; left?: number; right?: number };

interface AppLauncherProps {
  /** The app this page belongs to (highlighted in the grid). */
  current: AppKey;
  /** 'dark' on the dark admin sidebar, 'light' on light headers. */
  tone?: 'dark' | 'light';
  /** Which edge of the button the panel lines up with (right near the screen's right edge). */
  align?: 'left' | 'right';
}

function NineDots() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true" fill="currentColor">
      {[2, 8, 14].flatMap((y) => [2, 8, 14].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
    </svg>
  );
}

/** The 9-dot grid: every app of the suite this person may open (like a workspace launcher). */
export default function AppLauncher({ current, tone = 'light', align = 'left' }: AppLauncherProps) {
  const apps = useSuiteApps();
  const { t } = useAdminText(APP_LAUNCHER_TEXT);
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<PanelPosition | null>(null);
  const panelId = useId();

  // The panel is rendered into <body> (fixed), so narrow, clipped or transformed
  // containers such as the admin sidebar never cut it off.
  const toggle = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const top = rect.bottom + PANEL_GAP;
      setPosition(align === 'right' ? { top, right: window.innerWidth - rect.right } : { top, left: rect.left });
    }
    setIsOpen((open) => !open);
  };

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    const close = () => setIsOpen(false);
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', close);
    panelRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', close);
    };
  }, [isOpen]);

  if (apps.length < MIN_APPS_FOR_LAUNCHER) return null;

  const buttonTone = tone === 'dark'
    ? 'text-white/70 hover:bg-white/10 hover:text-white'
    : 'text-stone-500 hover:bg-stone-900/[0.05] hover:text-[#1A1714]';

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={t.open}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400 ${buttonTone} ${isOpen ? (tone === 'dark' ? 'bg-white/10 text-white' : 'bg-stone-900/[0.06] text-[#1A1714]') : ''}`}
      >
        <NineDots />
      </button>

      {isOpen && createPortal(
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label={t.title}
          style={position ?? undefined}
          className={`fixed z-[70] w-[19rem] max-w-[calc(100vw-1rem)] ${align === 'right' ? 'origin-top-right' : 'origin-top-left'} rounded-3xl bg-white p-3 text-[#1A1714] shadow-[0_24px_60px_-20px_rgba(26,23,20,0.35)] ring-1 ring-stone-200/80 motion-safe:animate-[launcherIn_160ms_cubic-bezier(0.16,1,0.3,1)]`}
        >
          <p className="px-2 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400">{t.title}</p>
          <ul className="grid grid-cols-2 gap-1.5">
            {apps.map((app) => {
              const Icon = APP_ICONS[app.key];
              const isCurrent = app.key === current;
              return (
                <li key={app.key}>
                  <a
                    href={app.href}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => setIsOpen(false)}
                    className={`group flex h-full flex-col gap-2 rounded-2xl p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400 ${isCurrent ? 'bg-stone-100' : 'hover:bg-stone-50'}`}
                  >
                    <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition group-hover:-translate-y-0.5 ${isCurrent ? 'bg-[#1A1714] text-white' : 'bg-stone-100 text-[#1A1714] group-hover:bg-white group-hover:shadow-sm'}`}>
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-[13px] font-semibold leading-tight">{t[`app_${app.key}`]}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-stone-500">{t[`hint_${app.key}`]}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>,
        document.body,
      )}
    </div>
  );
}
