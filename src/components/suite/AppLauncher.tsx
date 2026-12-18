import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import type { AppKey } from '../../lib/suite/apps';
import { useSuiteApps } from '../../lib/suite/useSuiteApps';
import { warmUpApp } from '../../lib/suite/warmUpApp';
import { APP_LAUNCHER_TEXT } from './appLauncherText';
import { APP_ICONS } from './appIcons';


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
  /** 'bar' = full-width button naming the current app (sidebars); 'icon' = just the 9 dots. */
  variant?: 'icon' | 'bar';
}

function NineDots() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true" fill="currentColor">
      {[2, 8, 14].flatMap((y) => [2, 8, 14].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
    </svg>
  );
}

function CurrentAppIcon({ appKey }: { appKey: AppKey }) {
  const Icon = APP_ICONS[appKey];
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#1A1714]">
      <Icon className="h-4 w-4" aria-hidden="true" strokeWidth={1.8} />
    </span>
  );
}

/** The 9-dot grid: every app of the suite this person may open (like a workspace launcher). */
export default function AppLauncher({ current, tone = 'light', align = 'left', variant = 'icon' }: AppLauncherProps) {
  const allApps = useSuiteApps();
  // The partner portal is one level up (all clients), not an app beside the shop's apps:
  // it is the link at the bottom of the panel, never a tile.
  const apps = allApps.filter((app) => app.audience === 'shop');
  const portal = allApps.find((app) => app.audience === 'agency');

  useEffect(() => {
    allApps.forEach((app) => warmUpApp(app.key));
  }, [allApps]);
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

  if (apps.length < MIN_APPS_FOR_LAUNCHER && !portal) return null;

  const buttonTone = tone === 'dark'
    ? 'text-white/70 hover:bg-white/10 hover:text-white'
    : 'text-stone-500 hover:bg-stone-900/[0.05] hover:text-[#1A1714]';

  return (
    <div ref={rootRef} className="relative">
      {variant === 'bar' ? (
        <button
          ref={buttonRef}
          type="button"
          onClick={toggle}
          aria-label={`${t[`app_${current}`]} – ${t.open}`}
          aria-expanded={isOpen}
          aria-controls={panelId}
          data-testid="current-app"
          className={`group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${isOpen ? 'bg-white/15' : 'bg-white/[0.06] hover:bg-white/10'}`}
        >
          <CurrentAppIcon appKey={current} />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{t[`app_${current}`]}</span>
          <span className="text-white/45 transition-colors group-hover:text-white/80"><NineDots /></span>
        </button>
      ) : (
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={t.open}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition duration-200 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400/70 ${buttonTone} ${isOpen ? (tone === 'dark' ? 'bg-white/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]' : 'glass-chip text-[#1A1714]') : ''}`}
      >
        <NineDots />
      </button>
      )}

      {isOpen && createPortal(
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label={t.title}
          style={position ?? undefined}
          className={`glass-panel fixed z-[70] w-[22rem] max-w-[calc(100vw-1rem)] rounded-2xl p-3 text-[#1A1714] ${align === 'right' ? 'origin-top-right' : 'origin-top-left'} motion-safe:animate-[launcherIn_160ms_cubic-bezier(0.16,1,0.3,1)]`}
        >
          <p className="px-1 px-1 pb-2 text-[11px] font-medium text-stone-500">{t.title}</p>
          <ul className="grid grid-cols-3 gap-1">
            {apps.map((app) => {
              const Icon = APP_ICONS[app.key];
              const isCurrent = app.key === current;
              return (
                <li key={app.key}>
                  <a
                    href={app.href}
                    title={t[`hint_${app.key}`]}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => setIsOpen(false)}
                    className="group flex flex-col items-center gap-2 rounded-xl px-1 py-2.5 text-center transition-colors duration-150 hover:bg-white/60 focus-visible:bg-white/70 focus-visible:outline-none"
                  >
                    <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-200 ${isCurrent ? 'bg-[#1A1714] text-white' : 'bg-stone-900/[0.04] text-stone-700 ring-1 ring-inset ring-stone-900/[0.06] group-hover:bg-white group-hover:text-[#1A1714]'}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" strokeWidth={1.6} />
                    </span>
                    <span className="text-[12px] font-medium leading-tight text-stone-700 group-hover:text-[#1A1714]">{t[`app_${app.key}`]}</span>
                  </a>
                </li>
              );
            })}
          </ul>
          {portal && (
            <a
              href={portal.href}
              onClick={() => setIsOpen(false)}
              className="mt-2 flex items-center gap-2 rounded-xl border-t border-stone-900/[0.06] px-2 pb-1 pt-3 text-[13px] font-medium text-stone-600 transition-colors hover:text-[#1A1714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400/70"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" strokeWidth={1.8} />
              {t.backToPortal}
            </a>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
