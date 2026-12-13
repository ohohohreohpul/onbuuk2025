import { useState } from 'react';
import { useAdminText } from '../../../lib/adminLanguage';
import { isAppOn, manageableShopApps, type SuiteApp } from '../../../lib/suite/apps';
import AppSwitchModal from '../../suite/AppSwitchModal';
import { APP_LAUNCHER_TEXT } from '../../suite/appLauncherText';
import { APPS_SETTINGS_TEXT } from '../../suite/appsSettingsText';
import { APP_ICONS } from '../../suite/appIcons';
import type { AgencyClient } from '../agencyApi';
import { useBackofficeText } from './useBackofficeText';

interface AppsTabProps {
  client: AgencyClient;
  isOwner: boolean;
  onChanged: () => void;
}

/** The client shop's apps, same list and switch popup as the shop's own Settings → Apps. */
export default function AppsTab({ client, isOwner, onChanged }: AppsTabProps) {
  const { t } = useBackofficeText();
  const { t: apps } = useAdminText(APPS_SETTINGS_TEXT);
  const { t: names } = useAdminText(APP_LAUNCHER_TEXT);
  const [editing, setEditing] = useState<SuiteApp | null>(null);
  const switches = client.app_switches;

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">{t.appsIntro}</p>
      {!isOwner && <p className="text-xs text-stone-500">{t.appsOwnerOnly}</p>}
      <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200">
        {manageableShopApps().map((app) => {
          const Icon = APP_ICONS[app.key];
          const isOn = isAppOn(app.key, switches);
          return (
            <li key={app.key} className="flex items-center gap-3 px-4 py-3.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900/[0.04] text-stone-700 ring-1 ring-inset ring-stone-900/[0.06]">
                <Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#1A1714]">{names[`app_${app.key}`]}</p>
                <p className="truncate text-xs text-stone-500">{app.isCore ? apps.coreNote : names[`hint_${app.key}`]}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${isOn ? 'bg-emerald-50 text-emerald-800' : 'bg-stone-100 text-stone-600'}`}>
                {app.isCore ? apps.always : isOn ? apps.on : apps.off}
              </span>
              {!app.isCore && isOwner && (
                <button type="button" onClick={() => setEditing(app)}
                  className="rounded-full border border-stone-200 px-3.5 py-1.5 text-sm font-semibold text-stone-700 transition hover:border-[#1A1714] hover:text-[#1A1714] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714]">
                  {apps.edit}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {editing && (
        <AppSwitchModal app={editing} businessId={client.id} isOn={isAppOn(editing.key, switches)}
          onClose={() => setEditing(null)} onSaved={onChanged} />
      )}
    </div>
  );
}
