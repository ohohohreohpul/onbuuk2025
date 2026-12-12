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

/** Each app keeps its own colour everywhere (like app icons on a Mac). */
const APP_TINTS: Record<AppKey, string> = {
  booking: 'from-[#FF8A5C] to-[#E5484D]',
  invoices: 'from-[#5EB1FF] to-[#2F6BFF]',
  'client-portal': 'from-[#B49BFF] to-[#7C4DFF]',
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
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition duration-200 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400/70 ${buttonTone} ${isOpen ? (tone === 'dark' ? 'bg-white/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]' : 'glass-chip text-[#1A1714]') : ''}`}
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
          className={`glass-panel fixed z-[70] w-[22rem] max-w-[calc(100vw-1rem)] rounded-[28px] p-4 text-[#1A1714] ${align === 'right' ? 'origin-top-right' : 'origin-top-left'} motion-safe:animate-[launcherIn_220ms_cubic-bezier(0.16,1,0.3,1)]`}
        >
          <p className="px-1 pb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500/80">{t.title}</p>
          <ul className="grid grid-cols-3 gap-x-2 gap-y-3">
            {apps.map((app, index) => {
              const Icon = APP_ICONS[app.key];
              const isCurrent = app.key === current;
              return (
                <li key={app.key} className="motion-safe:animate-[launcherIconIn_260ms_cubic-bezier(0.16,1,0.3,1)_both]" style={{ animationDelay: `${40 + index * 30}ms` }}>
                  <a
                    href={app.href}
                    title={t[`hint_${app.key}`]}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => setIsOpen(false)}
                    className="group flex flex-col items-center gap-2 rounded-2xl px-1 py-2 text-center transition-colors duration-200 hover:bg-white/50 focus-visible:bg-white/60 focus-visible:outline-none"
                  >
                    <span className={`app-icon relative inline-flex h-14 w-14 items-center justify-center rounded-[16px] bg-gradient-to-br text-white transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-1 group-hover:scale-[1.06] group-active:scale-95 ${APP_TINTS[app.key]}`}>
                      <Icon className="h-6 w-6 drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]" aria-hidden="true" strokeWidth={2} />
                    </span>
                    <span className="text-[12px] font-medium leading-tight text-[#1A1714]">{t[`app_${app.key}`]}</span>
                    <span aria-hidden="true" className={`-mt-1 h-1 w-1 rounded-full ${isCurrent ? 'bg-[#1A1714]/70' : 'bg-transparent'}`} />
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
