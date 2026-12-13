import { useState } from 'react';
import { adminAuth } from '../../lib/adminAuth';
import { useAdminText } from '../../lib/adminLanguage';
import { isAppOn, manageableShopApps, type SuiteApp } from '../../lib/suite/apps';
import { useAppSwitches } from '../../lib/suite/useSuiteApps';
import { ADMIN_STATUS_PILL, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import { APP_LAUNCHER_TEXT } from './appLauncherText';
import { APPS_SETTINGS_TEXT } from './appsSettingsText';
import { APP_ICONS } from './appIcons';
import AppSwitchModal from './AppSwitchModal';

const ROLES_THAT_MANAGE_APPS = ['owner', 'admin'];

/** Settings → Apps: every shop app with its status; "Bearbeiten" opens the switch popup. */
export default function AppsSettings() {
  const { t } = useAdminText(APPS_SETTINGS_TEXT);
  const { t: names } = useAdminText(APP_LAUNCHER_TEXT);
  const { businessId, switches, isLoaded } = useAppSwitches();
  const [editing, setEditing] = useState<SuiteApp | null>(null);
  const canManage = ROLES_THAT_MANAGE_APPS.includes(adminAuth.getCurrentUser()?.role ?? '');

  return (
    <section aria-labelledby="apps-settings-title" className="space-y-5">
      <div>
        <h2 id="apps-settings-title" className="text-lg font-semibold text-[#1A1714]">{t.title}</h2>
        <p className="mt-1 max-w-2xl text-sm text-stone-600">{t.intro}</p>
        {!canManage && <p className="mt-2 text-sm text-stone-500">{t.readOnly}</p>}
      </div>

      {isLoaded && !businessId && <p role="alert" className="text-sm text-red-700">{t.loadError}</p>}

      <ul className="divide-y divide-stone-900/[0.06] rounded-2xl bg-white/60 ring-1 ring-stone-900/[0.06]">
        {manageableShopApps().map((app) => {
          const Icon = APP_ICONS[app.key];
          const isOn = isAppOn(app.key, switches);
          const status = app.isCore ? t.always : isOn ? t.on : t.off;
          return (
            <li key={app.key} className="flex items-center gap-4 px-4 py-3.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900/[0.04] text-stone-700 ring-1 ring-inset ring-stone-900/[0.06]">
                <Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#1A1714]">{names[`app_${app.key}`]}</p>
                <p className="truncate text-xs text-stone-500">{app.isCore ? t.coreNote : names[`hint_${app.key}`]}</p>
              </div>
              <span className={`${ADMIN_STATUS_PILL} ${isOn ? 'bg-emerald-50 text-emerald-800' : 'bg-stone-100 text-stone-600'}`}>
                {isLoaded ? status : '…'}
              </span>
              {!app.isCore && canManage && businessId && (
                <button type="button" onClick={() => setEditing(app)} className={ADMIN_TERTIARY_BUTTON}>{t.edit}</button>
              )}
            </li>
          );
        })}
      </ul>

      {editing && businessId && (
        <AppSwitchModal app={editing} businessId={businessId} isOn={isAppOn(editing.key, switches)}
          onClose={() => setEditing(null)} />
      )}
    </section>
  );
}
