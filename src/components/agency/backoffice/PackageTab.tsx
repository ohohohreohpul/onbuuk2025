import { fieldInput, fieldLabel } from '../AgencyModal';
import { useAgencyText } from '../useAgencyText';
import type { AgencyClient } from '../agencyApi';
import { MAX_AI_REPLIES, isAiAllowanceValid, type PlanState } from './planState';
import PlanChoice from '../PlanChoice';
import InvoiceHandoff from './InvoiceHandoff';
import { PackageFields } from './ProfileFields';
import type { ProfileErrors, ProfileField, ProfileForm } from './clientProfile';


interface PackageTabProps {
  client: AgencyClient;
  isOwner: boolean;
  isActive: boolean;
  form: ProfileForm;
  errors: ProfileErrors;
  onChange: (field: ProfileField, value: string) => void;
  planState: PlanState;
  onPlanChange: (next: PlanState) => void;
}

/** Product plan and AI replies (as before) plus the agency's own package, fees and billing day. */
export default function PackageTab({ client, isOwner, isActive, form, errors, onChange, planState, onPlanChange }: PackageTabProps) {
  const { t } = useAgencyText();
  const isAiValid = isAiAllowanceValid(planState.aiReplies);

  return (
    <div className="space-y-6">
      <fieldset disabled={!isOwner || !isActive}>
        <legend className={fieldLabel}>{t.plan}</legend>
        <PlanChoice value={planState.plan} onChange={(plan) => onPlanChange({ ...planState, plan })} disabled={!isOwner || !isActive} />
      </fieldset>

      <label className="block">
        <span className={fieldLabel}>{t.aiAllowance}</span>
        <input type="number" inputMode="numeric" min={0} max={MAX_AI_REPLIES} step={100} value={planState.aiReplies}
          disabled={!isOwner} onChange={(event) => onPlanChange({ ...planState, aiReplies: event.target.value })}
          aria-invalid={!isAiValid} className={`${fieldInput} disabled:bg-stone-50 disabled:text-stone-500`} />
        <span className="mt-1.5 block text-xs text-stone-500">{t.aiAllowanceHint}</span>
      </label>

      <PackageFields form={form} errors={errors} onChange={onChange} isOwner={isOwner} />

      <div className="border-t border-stone-100 pt-5">
        <InvoiceHandoff client={client} />
      </div>
    </div>
  );
}
