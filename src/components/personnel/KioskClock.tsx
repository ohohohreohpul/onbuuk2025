import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Coffee, Lock, LogIn, LogOut, Play } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_PRIMARY_BUTTON, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import KioskPersonScreen from './KioskPersonScreen';
import PinPad from './PinPad';
import {
  checkKioskCode, kioskAction, kioskStatus, loadKiosk, setKioskCode,
  type KioskAction, type KioskData, type KioskPerson, type KioskState,
} from './personnelApi';
import { errorText } from './personnelFormat';
import { fill, PERSONNEL_TEXT } from './personnelText';
import { STAFF_TOOLS_TEXT } from './staffToolsText';

const PIN_LENGTH = 4;
const CODE_MAX = 8;
const CODE_MIN = 4;
const RESULT_MS = 4000;
const REFRESH_MS = 60_000;
const TICK_MS = 15_000;
/** The person screen closes by itself so the next person never sees someone else's buttons. */
const PERSON_IDLE_MS = 20_000;

type Screen =
  | { kind: 'list' }
  | { kind: 'pin'; person: KioskPerson }
  | { kind: 'person'; person: KioskPerson; pin: string; state: KioskState }
  | { kind: 'exit' }
  | { kind: 'setup' };

/**
 * Full-screen salon clock for a shared tablet (logged in as the owner). Staff tap their name,
 * type their PIN, then choose Kommen / Pause / Pause beenden / Gehen. Leaving the screen needs
 * the owner's exit code, so staff never reach the admin.
 */
export default function KioskClock({ onClose }: { onClose: () => void }) {
  const { t, locale } = useAdminText(STAFF_TOOLS_TEXT);
  const { t: base } = useAdminText(PERSONNEL_TEXT);
  const [data, setData] = useState<KioskData | null>(null);
  const [screen, setScreen] = useState<Screen>({ kind: 'list' });
  const [digits, setDigits] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [now, setNow] = useState(() => new Date());
  const time = useCallback((value: string | Date) => new Date(value).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }), [locale]);

  const reload = useCallback(() => {
    loadKiosk()
      .then((next) => {
        setData(next);
        if (!next.has_exit_code) setScreen({ kind: 'setup' });
      })
      .catch((loadError) => setNotice({ text: errorText(loadError, base), isError: true }));
  }, [base]);

  useEffect(() => {
    reload();
    const refresh = window.setInterval(reload, REFRESH_MS);
    const tick = window.setInterval(() => setNow(new Date()), TICK_MS);
    document.documentElement.requestFullscreen?.().catch(() => undefined);
    return () => {
      window.clearInterval(refresh);
      window.clearInterval(tick);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, [reload]);

  useEffect(() => {
    if (!notice || notice.isError) return undefined;
    const timer = window.setTimeout(() => setNotice(null), RESULT_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (screen.kind !== 'person' && screen.kind !== 'pin') return undefined;
    const timer = window.setTimeout(() => goTo({ kind: 'list' }), PERSON_IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [screen]);

  function goTo(next: Screen) {
    setDigits('');
    setScreen(next);
  }

  const run = async <T,>(work: () => Promise<T>): Promise<T | null> => {
    setBusy(true);
    try {
      return await work();
    } catch (runError) {
      setDigits('');
      setNotice({ text: errorText(runError, base), isError: true });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const unlock = async (person: KioskPerson, pin: string) => {
    const state = await run(() => kioskStatus(person.id, pin));
    if (!state) return;
    if (state.state === 'wrong_pin') {
      setDigits('');
      setNotice({ text: t.clockWrongPin, isError: true });
      return;
    }
    setNotice(null);
    goTo({ kind: 'person', person, pin, state });
  };

  const act = async (action: KioskAction) => {
    if (screen.kind !== 'person') return;
    const { person, pin } = screen;
    const state = await run(() => kioskAction(person.id, pin, action));
    if (!state) return;
    if (state.state === 'wrong_pin') {
      goTo({ kind: 'pin', person });
      setNotice({ text: t.clockWrongPin, isError: true });
      return;
    }
    const message = { in: t.doneIn, break_start: t.doneBreakStart, break_end: t.doneBreakEnd, out: t.doneOut }[action];
    setNotice({ text: fill(message, { name: person.name, time: time(new Date()) }), isError: false });
    goTo({ kind: 'list' });
    reload();
  };

  const typePin = (value: string) => {
    setDigits(value);
    if (screen.kind === 'pin' && value.length === PIN_LENGTH) unlock(screen.person, value);
  };

  const confirmCode = async () => {
    if (screen.kind === 'setup') {
      const saved = await run(async () => { await setKioskCode(digits); return true; });
      if (saved) {
        setNotice(null);
        goTo({ kind: 'list' });
        reload();
      }
      return;
    }
    const isRight = await run(() => checkKioskCode(digits));
    if (isRight) {
      onClose();
      return;
    }
    if (isRight === false) {
      setDigits('');
      setNotice({ text: t.clockWrongCode, isError: true });
    }
  };

  const people = data?.people ?? [];
  const isCodeScreen = screen.kind === 'exit' || screen.kind === 'setup';
  const status = (person: KioskPerson) => {
    if (!person.has_pin) return { text: t.clockNoPin, tone: 'text-stone-500', dot: 'bg-stone-300' };
    if (person.break_started_at) return { text: fill(t.clockOnBreak, { time: time(person.break_started_at) }), tone: 'text-amber-800', dot: 'bg-amber-400' };
    if (person.started_at) return { text: fill(t.clockIn, { time: time(person.started_at) }), tone: 'text-emerald-800', dot: 'bg-emerald-500' };
    return { text: t.clockOut, tone: 'text-stone-500', dot: 'bg-stone-300' };
  };

  return createPortal(
    <div className="fixed inset-0 z-[200] flex flex-col overflow-y-auto bg-[#F4F1EC] px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]"
      role="dialog" aria-modal="true" aria-label={t.clockTitle}>
      <header className="mx-auto flex w-full max-w-4xl items-center gap-3">
        {(screen.kind === 'pin' || screen.kind === 'person' || screen.kind === 'exit') && (
          <button type="button" onClick={() => { setNotice(null); goTo({ kind: 'list' }); }} className={ADMIN_TERTIARY_BUTTON}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t.back}
          </button>
        )}
        <h1 className="text-xl font-semibold tracking-tight text-[#1A1714]">{t.clockTitle}</h1>
        <p className="ml-auto text-2xl font-light tabular-nums text-stone-500">{time(now)}</p>
      </header>

      <main className="mx-auto mt-8 flex w-full max-w-4xl flex-1 flex-col">
        {notice && (
          <p role={notice.isError ? 'alert' : 'status'}
            className={`mb-6 rounded-2xl px-5 py-4 text-center text-lg ${notice.isError ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-900'}`}>
            {notice.text}
          </p>
        )}

        {screen.kind === 'list' && (
          <>
            <p className="mb-5 text-center text-stone-500">{t.clockTap}</p>
            {people.length === 0 && data && <p className="text-center text-stone-500">{t.clockEmpty}</p>}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {people.map((person) => {
                const line = status(person);
                return (
                  <li key={person.id}>
                    <button type="button" disabled={!person.has_pin} onClick={() => { setNotice(null); goTo({ kind: 'pin', person }); }}
                      className="flex w-full flex-col items-start gap-1 rounded-3xl bg-white/80 p-5 text-left ring-1 ring-inset ring-stone-900/[0.06] transition active:scale-[0.98] disabled:opacity-50">
                      <span className="text-lg font-semibold text-[#1A1714]">{person.name}</span>
                      <span className={`flex items-center gap-1.5 text-sm ${line.tone}`}>
                        <span className={`h-2 w-2 rounded-full ${line.dot}`} aria-hidden="true" />{line.text}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {screen.kind === 'pin' && (
          <>
            <p className="mb-6 text-center text-lg font-medium text-[#1A1714]">{fill(t.clockEnterPin, { name: screen.person.name })}</p>
            <PinPad value={digits} length={PIN_LENGTH} onChange={typePin} label={t.pinTitle} isDisabled={busy} />
          </>
        )}

        {screen.kind === 'person' && (
          <KioskPersonScreen state={screen.state} name={screen.person.name} busy={busy} time={time} onAction={act}
            icons={{ in: LogIn, break_start: Coffee, break_end: Play, out: LogOut }} />
        )}

        {isCodeScreen && (
          <>
            <p className="mb-2 text-center text-lg font-medium text-[#1A1714]">{screen.kind === 'setup' ? t.setupTitle : t.clockExitCode}</p>
            {screen.kind === 'setup' && <p className="mx-auto mb-6 max-w-sm text-center text-sm text-stone-500">{t.setupHint}</p>}
            <PinPad value={digits} length={CODE_MAX} minLength={CODE_MIN} onChange={setDigits} label={t.clockExitCode} isDisabled={busy} />
            <div className="mx-auto mt-6 flex w-full max-w-xs flex-col gap-2">
              <button type="button" onClick={confirmCode} disabled={busy || digits.length < CODE_MIN} className={`${ADMIN_PRIMARY_BUTTON} justify-center py-3`}>
                {screen.kind === 'setup' ? t.setupSave : t.clockExit}
              </button>
              {screen.kind === 'setup' && <button type="button" onClick={onClose} className={`${ADMIN_TERTIARY_BUTTON} justify-center`}>{t.cancel}</button>}
            </div>
          </>
        )}
      </main>

      {screen.kind === 'list' && (
        <footer className="mx-auto mt-8 flex w-full max-w-4xl justify-end">
          <button type="button" onClick={() => { setNotice(null); goTo({ kind: 'exit' }); }} className={`${ADMIN_TERTIARY_BUTTON} text-stone-400`}>
            <Lock className="h-4 w-4" aria-hidden="true" />{t.clockExit}
          </button>
        </footer>
      )}
    </div>,
    document.body,
  );
}
