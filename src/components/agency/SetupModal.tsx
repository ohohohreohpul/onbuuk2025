import { ChevronRight, Landmark, Mail, Palette, type LucideIcon } from 'lucide-react';
import AgencyModal from './AgencyModal';
import { useAgencyText } from './useAgencyText';

export type SetupStep = 'branding' | 'email' | 'invoiceSettings';

interface SetupModalProps {
  emailLabel: string;
  invoiceLabel: string;
  onOpen: (step: SetupStep) => void;
  onClose: () => void;
}

interface SetupRow {
  step: SetupStep;
  icon: LucideIcon;
  label: string;
  hint: string;
}

/** One place for the once-only agency setup, so the client list keeps only daily actions. */
export default function SetupModal({ emailLabel, invoiceLabel, onOpen, onClose }: SetupModalProps) {
  const { t } = useAgencyText();
  const rows: readonly SetupRow[] = [
    { step: 'branding', icon: Palette, label: t.branding, hint: t.setupBrandHint },
    { step: 'email', icon: Mail, label: emailLabel, hint: t.setupEmailHint },
    { step: 'invoiceSettings', icon: Landmark, label: invoiceLabel, hint: t.setupInvoiceHint },
  ];

  return (
    <AgencyModal title={t.setupTitle} subtitle={t.setupBody} closeLabel={t.close} onClose={onClose}>
      <ul className="-mx-2 space-y-1">
        {rows.map(({ step, icon: Icon, label, hint }) => (
          <li key={step}>
            <button type="button" onClick={() => onOpen(step)}
              className="group flex w-full items-center gap-4 rounded-2xl px-3 py-3 text-left transition hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714]">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600 transition group-hover:bg-white group-hover:shadow-sm">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[#1A1714]">{label}</span>
                <span className="block text-sm text-stone-500">{hint}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-stone-600" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </AgencyModal>
  );
}
