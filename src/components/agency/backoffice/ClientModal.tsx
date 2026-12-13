import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import AgencyModal, { primaryButton, secondaryButton } from '../AgencyModal';
import { useAgencyText } from '../useAgencyText';
import { setClientPlan, type AgencyClient } from '../agencyApi';
import { saveClientProfile } from './backofficeApi';
import { useBackofficeText } from './useBackofficeText';
import { clientStatusOf } from './clientStatus';
import { validateProfileForm, type ProfileField } from './clientProfile';
import { formatCustomerNumber } from './customerDataText';
import { useProfileForm } from './useProfileForm';
import ClientTabs, { type ClientTab } from './ClientTabs';
import ShopQuickActions from './ShopQuickActions';
import { CustomerFields, NotesField } from './ProfileFields';
import PackageTab from './PackageTab';
import { isAiAllowanceValid, type PlanState } from './planState';
import AppsTab from './AppsTab';
import OwnerLoginTab from './OwnerLoginTab';
import SetupTab from './SetupTab';
import StatusTab from './StatusTab';
import InvoicesTab from '../billing/InvoicesTab';
import type { AgencyBilling } from '../billing/useAgencyBilling';

interface ClientModalProps {
  client: AgencyClient;
  isOwner: boolean;
  canOpen: boolean;
  /** Opens the shop's admin, optionally at a path like /admin?view=services. */
  onOpenShop: (client: AgencyClient, adminPath?: string) => void;
  onClose: () => void;
  /** Reload the overview; the popup stays open on the same tab. */
  onChanged: () => Promise<void>;
  /** The agency's invoices, shared with the portal home. */
  billing: AgencyBilling;
}

const FORM_TABS: readonly ClientTab[] = ['customer', 'package'];
const PACKAGE_FIELDS: readonly ProfileField[] = ['package_name', 'setup_fee', 'monthly_fee', 'billing_day'];
const SAVED_MS = 2000;

const initialPlan = (client: AgencyClient): PlanState => ({
  plan: client.plan_type === 'pro' ? 'pro' : 'social',
  aiReplies: String(client.ai_monthly_allowance),
});

/** One customer, in tabs: record, package & price, invoices, apps, owner login, setup checklist, status. */
export default function ClientModal({ client, isOwner, canOpen, onOpenShop, onClose, onChanged, billing }: ClientModalProps) {
  const { t: agencyText } = useAgencyText();
  const { t } = useBackofficeText();
  const [tab, setTab] = useState<ClientTab>('customer');
  const profileForm = useProfileForm(client.profile);
  const [planState, setPlanState] = useState<PlanState>(() => initialPlan(client));
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isActive = clientStatusOf(client) === 'active';
  const label = client.profile ? client.profile.customer_label || formatCustomerNumber(client.profile.customer_number) : null;

  const savePlanIfChanged = async () => {
    const initial = initialPlan(client);
    if (!isOwner || (planState.plan === initial.plan && planState.aiReplies === initial.aiReplies)) return;
    // A paused or cancelled shop keeps its stop; only the AI allowance changes then.
    await setClientPlan(client.id, isActive ? planState.plan : 'paused', Number(planState.aiReplies));
  };

  const save = async () => {
    if (isSaving) return;
    const payload = profileForm.checkedPayload();
    if (!payload || !isAiAllowanceValid(planState.aiReplies)) {
      // Show the tab that holds the first problem.
      const invalid = Object.keys(validateProfileForm(profileForm.form)) as ProfileField[];
      const isCustomerProblem = invalid.some((field) => !PACKAGE_FIELDS.includes(field));
      setTab(isCustomerProblem ? 'customer' : 'package');
      setError(t.fixErrors);
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await saveClientProfile(client.id, payload);
      await savePlanIfChanged();
      await onChanged();
      setIsSaved(true);
      window.setTimeout(() => setIsSaved(false), SAVED_MS);
    } catch (saveError) {
      console.error('Could not save the customer:', saveError);
      setError(saveError instanceof Error && saveError.message ? saveError.message : agencyText.saveFailed);
    } finally {
      setIsSaving(false);
    }
  };

  const reload = () => {
    onChanged().catch((reloadError) => console.error('Could not refresh the agency:', reloadError));
  };

  const footer = FORM_TABS.includes(tab) ? (
    <>
      <button type="button" onClick={onClose} className={secondaryButton}>{agencyText.close}</button>
      <button type="button" onClick={save} disabled={isSaving} className={primaryButton}>
        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : isSaved && <Check className="h-4 w-4" aria-hidden="true" />}
        {isSaving ? agencyText.saving : isSaved ? t.saved : agencyText.save}
      </button>
    </>
  ) : undefined;

  return (
    <AgencyModal wide title={client.name} closeLabel={agencyText.close} onClose={onClose} footer={footer}
      subtitle={label ? `${t.customerNumber} ${label}` : agencyText.clientTitle}>
      <div className="space-y-5">
        <ShopQuickActions client={client} canOpen={canOpen} onOpenShop={() => onOpenShop(client)} />
        <ClientTabs active={tab} onSelect={(next) => { setTab(next); setError(null); }} />

        <div role="tabpanel">
          {tab === 'customer' && (
            <div className="space-y-4">
              <CustomerFields form={profileForm.form} errors={profileForm.errors} onChange={profileForm.update} />
              <NotesField form={profileForm.form} errors={profileForm.errors} onChange={profileForm.update} />
            </div>
          )}
          {tab === 'package' && (
            <PackageTab isOwner={isOwner} isActive={isActive} form={profileForm.form}
              errors={profileForm.errors} onChange={profileForm.update} planState={planState} onPlanChange={setPlanState}
              onShowInvoices={() => { setTab('invoices'); setError(null); }} />
          )}
          {tab === 'invoices' && <InvoicesTab client={client} billing={billing} isOwner={isOwner} />}
          {tab === 'apps' && <AppsTab client={client} isOwner={isOwner} onChanged={reload} />}
          {tab === 'owner' && <OwnerLoginTab client={client} onChanged={reload} />}
          {tab === 'setup' && <SetupTab client={client} canOpen={canOpen} onOpenAt={(path) => onOpenShop(client, path)} />}
          {tab === 'status' && <StatusTab client={client} isOwner={isOwner} onChanged={reload} />}
        </div>

        {error && FORM_TABS.includes(tab) && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </div>
    </AgencyModal>
  );
}
