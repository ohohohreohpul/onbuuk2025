import { ChevronRight } from 'lucide-react';
import { fillText } from '../../lib/bookingLanguage';
import { useAgencyText } from './useAgencyText';
import type { AgencyClient } from './agencyApi';
import { isClientActive, setupStage, type SetupStage } from './agencyMetrics';
import { useBackofficeText } from './backoffice/useBackofficeText';
import { STATUS_DOT, clientStatusOf } from './backoffice/clientStatus';

const STAGE_STYLE: Record<SetupStage, string> = {
  services: 'bg-amber-50 text-amber-800 ring-amber-200',
  team: 'bg-amber-50 text-amber-800 ring-amber-200',
  first_booking: 'bg-sky-50 text-sky-800 ring-sky-200',
  live: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
};

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return `${parts[0]?.[0] ?? '?'}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toUpperCase();
};

function useClientLabels() {
  const { t, locale } = useAgencyText();
  const number = new Intl.NumberFormat(locale);
  return {
    t,
    plan: (client: AgencyClient) => (client.plan_type === 'pro' ? t.planPro : t.planSocial),
    stage: (client: AgencyClient) => t[`stage_${setupStage(client)}` as const],
    ai: (client: AgencyClient) => fillText(t.aiUsage, {
      used: number.format(Number(client.ai_used_this_month)),
      allowance: number.format(Number(client.ai_monthly_allowance)),
    }),
    number,
  };
}

function StatusBadge({ client }: { client: AgencyClient }) {
  const { t } = useBackofficeText();
  const status = clientStatusOf(client);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600">
      <span className={`h-2 w-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
      {t[`status_${status}`]}
    </span>
  );
}

/** "K-0007 · anna@lotus.de" under the shop name. */
const subline = (client: AgencyClient): string =>
  [client.profile?.customer_label, client.owner_email ?? client.profile?.email ?? client.permalink].filter(Boolean).join(' · ');

function StageBadge({ client, label }: { client: AgencyClient; label: string }) {
  const style = isClientActive(client) ? STAGE_STYLE[setupStage(client)] : 'bg-stone-100 text-stone-500 ring-stone-200';
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${style}`}>{label}</span>;
}

function Avatar({ client, color }: { client: AgencyClient; color: string }) {
  return (
    <span aria-hidden="true" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold tracking-wide text-white"
      style={{ backgroundColor: isClientActive(client) ? color : '#a8a29e' }}>
      {initialsOf(client.name)}
    </span>
  );
}

interface ClientListProps {
  clients: AgencyClient[];
  brandColor: string;
  onEdit: (client: AgencyClient) => void;
}

/** Rows show status only; everything else happens in the client popup. Cards on phones, a table from md up. */
export default function ClientList({ clients, brandColor, onEdit }: ClientListProps) {
  const labels = useClientLabels();
  const { t } = labels;
  const { t: bo } = useBackofficeText();

  return (
    <>
      <ul className="divide-y divide-stone-100 md:hidden">
        {clients.map((client) => (
          <li key={client.id}>
            <button type="button" onClick={() => onEdit(client)}
              className="flex w-full items-center gap-3 px-4 py-4 text-left transition active:bg-stone-50">
              <Avatar client={client} color={brandColor} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-[#1A1714]">{client.name}</span>
                <span className="block truncate text-xs text-stone-400">{subline(client)}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                  <StatusBadge client={client} />
                  <span aria-hidden="true">·</span>
                  <span>{labels.plan(client)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{labels.number.format(Number(client.bookings_30d))} {t.colBookings}</span>
                </span>
                <span className="mt-2 block"><StageBadge client={client} label={labels.stage(client)} /></span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-stone-300" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      <table className="hidden w-full text-left text-sm md:table">
        <thead>
          <tr className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-400">
            <th scope="col" className="px-6 py-3 font-semibold">{t.colShop}</th>
            <th scope="col" className="px-4 py-3 font-semibold">{bo.colStatus}</th>
            <th scope="col" className="px-4 py-3 font-semibold">{t.colPlan}</th>
            <th scope="col" className="px-4 py-3 font-semibold">{t.colSetup}</th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">{t.colBookings}</th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">{t.colAi}</th>
            <th scope="col" className="px-6 py-3"><span className="sr-only">{t.edit}</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {clients.map((client) => (
            <tr key={client.id} className="group transition hover:bg-stone-50/70">
              <td className="px-6 py-4">
                <span className="flex items-center gap-3">
                  <Avatar client={client} color={brandColor} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-[#1A1714]">{client.name}</span>
                    <span className="block truncate text-xs text-stone-400">{subline(client)}</span>
                  </span>
                </span>
              </td>
              <td className="px-4 py-4"><StatusBadge client={client} /></td>
              <td className="px-4 py-4 text-stone-600">{labels.plan(client)}</td>
              <td className="px-4 py-4"><StageBadge client={client} label={labels.stage(client)} /></td>
              <td className="px-4 py-4 text-right tabular-nums text-stone-700">{labels.number.format(Number(client.bookings_30d))}</td>
              <td className="px-4 py-4 text-right tabular-nums text-stone-500">{labels.ai(client)}</td>
              <td className="px-6 py-4 text-right">
                <button type="button" onClick={() => onEdit(client)}
                  className="rounded-full border border-stone-200 px-4 py-1.5 text-sm font-semibold text-stone-700 transition hover:border-[#1A1714] hover:text-[#1A1714] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714]">
                  {t.edit}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
