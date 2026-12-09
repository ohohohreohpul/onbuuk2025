import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import AgencyModal, { fieldInput, fieldLabel, primaryButton, secondaryButton } from './AgencyModal';
import { AGENCY_TEXT } from './agencyText';
import { saveBranding, type Agency, type AgencyBranding } from './agencyApi';
import { brandingErrors, toBranding, type BrandingForm } from './brandingForm';

interface BrandingModalProps {
  agency: Agency;
  onClose: () => void;
  onSaved: () => void;
}

export default function BrandingModal({ agency, onClose, onSaved }: BrandingModalProps) {
  const { t } = useAdminText(AGENCY_TEXT);
  const [form, setForm] = useState<BrandingForm>({
    name: agency.name,
    logo_url: agency.logo_url ?? '',
    favicon_url: agency.favicon_url ?? '',
    primary_color: agency.primary_color,
    sender_name: agency.sender_name ?? '',
    support_email: agency.support_email ?? '',
    terms_url: agency.terms_url ?? '',
    privacy_url: agency.privacy_url ?? '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const errors = brandingErrors(form);
  const messages: Record<string, string> = { url: t.httpsOnly, email: t.invalidEmail, color: t.invalidColor, name: t.nameLength };
  const set = (key: keyof BrandingForm) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async () => {
    if (Object.keys(errors).length > 0 || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const branding: AgencyBranding = toBranding(form);
      await saveBranding(agency.id, branding);
      onSaved();
    } catch (saveError) {
      console.error('Could not save agency branding:', saveError);
      setError(t.saveFailed);
      setIsSaving(false);
    }
  };

  const field = (key: keyof BrandingForm, label: string, type = 'text', placeholder = '') => (
    <label className="block">
      <span className={fieldLabel}>{label}</span>
      <input type={type} value={form[key]} onChange={set(key)} placeholder={placeholder}
        aria-invalid={Boolean(errors[key])} className={fieldInput} />
      {errors[key] && <span className="mt-1 block text-xs text-red-700">{messages[errors[key] as string]}</span>}
    </label>
  );

  const initials = form.name.trim().slice(0, 2).toUpperCase() || '··';

  return (
    <AgencyModal title={t.brandingTitle} subtitle={t.brandingBody} closeLabel={t.close} onClose={onClose}
      footer={(
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>{t.cancel}</button>
          <button type="button" onClick={save} disabled={Object.keys(errors).length > 0 || isSaving} className={primaryButton}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSaving ? t.saving : t.save}
          </button>
        </>
      )}>
      <div className="space-y-5">
        <div className="flex items-center gap-4 rounded-2xl border border-stone-100 bg-stone-50 p-4" aria-label={t.preview}>
          {form.logo_url && !errors.logo_url ? (
            <img src={form.logo_url} alt="" width={44} height={44} className="h-11 w-11 rounded-xl bg-white object-contain" />
          ) : (
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: errors.primary_color ? '#1A1714' : form.primary_color }}>{initials}</span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#1A1714]">{form.name || '—'}</p>
            <span className="mt-1 inline-block h-1.5 w-16 rounded-full" style={{ backgroundColor: errors.primary_color ? '#d6d3d1' : form.primary_color }} />
          </div>
        </div>

        {field('name', t.agencyName)}
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          {field('logo_url', t.logoUrl, 'url', 'https://')}
          <label className="block">
            <span className={fieldLabel}>{t.primaryColor}</span>
            <span className="mt-1.5 flex items-center gap-2">
              <input type="color" value={errors.primary_color ? '#1A1714' : form.primary_color} onChange={set('primary_color')}
                aria-label={t.primaryColor} className="h-11 w-11 cursor-pointer rounded-xl border border-stone-200 bg-white p-1" />
              <input value={form.primary_color} onChange={set('primary_color')} aria-invalid={Boolean(errors.primary_color)}
                className={`${fieldInput} mt-0 w-28 font-mono text-sm`} />
            </span>
            {errors.primary_color && <span className="mt-1 block text-xs text-red-700">{t.invalidColor}</span>}
          </label>
        </div>
        {field('favicon_url', t.faviconUrl, 'url', 'https://')}
        <div className="grid gap-4 sm:grid-cols-2">
          {field('sender_name', t.senderName)}
          {field('support_email', t.supportEmail, 'email')}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('terms_url', t.termsUrl, 'url', 'https://')}
          {field('privacy_url', t.privacyUrl, 'url', 'https://')}
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </div>
    </AgencyModal>
  );
}
