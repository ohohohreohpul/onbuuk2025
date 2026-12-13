import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAdminText } from '../../lib/adminLanguage';
import type { SuiteApp } from '../../lib/suite/apps';
import { SUITE_APPS_CHANGED_EVENT } from '../../lib/suite/useSuiteApps';
import { ADMIN_MODAL, ADMIN_MODAL_BACKDROP, ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON } from '../admin/adminUi';
import { APP_LAUNCHER_TEXT } from './appLauncherText';
import { APPS_SETTINGS_TEXT } from './appsSettingsText';
import { APP_ICONS } from './appIcons';

interface AppSwitchModalProps {
  app: SuiteApp;
  businessId: string;
  isOn: boolean;
  onClose: () => void;
  /** Called after a successful switch (e.g. the agency portal reloads its client list). */
  onSaved?: () => void;
}

/** Popup to switch one app on or off for the open shop. */
export default function AppSwitchModal({ app, businessId, isOn, onClose, onSaved }: AppSwitchModalProps) {
  const { t } = useAdminText(APPS_SETTINGS_TEXT);
  const { t: names } = useAdminText(APP_LAUNCHER_TEXT);
  const [isEnabled, setIsEnabled] = useState(isOn);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const Icon = APP_ICONS[app.key];

  const save = async () => {
    setIsSaving(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('set_business_app', {
      p_business_id: businessId, p_app_key: app.key, p_enabled: isEnabled,
    });
    setIsSaving(false);
    if (rpcError) {
      console.error('Could not switch the app:', rpcError);
      setError(t.saveError);
      return;
    }
    window.dispatchEvent(new Event(SUITE_APPS_CHANGED_EVENT));
    onSaved?.();
    onClose();
  };

  return (
    <div className={ADMIN_MODAL_BACKDROP} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="app-switch-title"
        className={`${ADMIN_MODAL} max-w-md p-6`} onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-stone-900/[0.04] text-stone-700 ring-1 ring-inset ring-stone-900/[0.06]">
            <Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
          </span>
          <div>
            <h2 id="app-switch-title" className="text-base font-semibold text-[#1A1714]">{names[`app_${app.key}`]}</h2>
            <p className="text-sm text-stone-500">{names[`hint_${app.key}`]}</p>
          </div>
        </div>

        <label className="mt-6 flex cursor-pointer items-center justify-between rounded-2xl bg-white/70 px-4 py-3 ring-1 ring-stone-900/[0.06]">
          <span className="text-sm font-medium text-[#1A1714]">{t.switchLabel}</span>
          <input type="checkbox" role="switch" checked={isEnabled} onChange={(event) => setIsEnabled(event.target.checked)}
            className="peer sr-only" />
          <span aria-hidden="true" className="relative h-6 w-10 rounded-full bg-stone-300 transition-colors peer-checked:bg-[#1A1714] peer-focus-visible:ring-2 peer-focus-visible:ring-stone-400 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4" />
        </label>
        {!isEnabled && <p className="mt-3 text-sm text-stone-500">{t.offNote}</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON}>{t.cancel}</button>
          <button type="button" onClick={save} disabled={isSaving || isEnabled === isOn} className={ADMIN_PRIMARY_BUTTON}>
            {isSaving ? t.saving : t.save}
          </button>
        </div>
      </div>
    </div>
  );
}
