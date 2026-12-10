import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import AgencyModal, { fieldInput, fieldLabel, primaryButton, secondaryButton } from './AgencyModal';
import { useBrandedText } from '../../lib/useBrandedText';
import { fillText } from '../../lib/bookingLanguage';
import { EMAIL_SENDER_TEXT } from './emailSenderText';
import { loadEmailSender, saveEmailSender, type EmailSender } from './emailSenderApi';
import { emailSenderErrors, type EmailSenderForm } from './emailSenderForm';

interface EmailSenderModalProps {
  agencyId: string;
  onClose: () => void;
}

const EMPTY: EmailSenderForm = { fromEmail: '', server: '', username: '', password: '' };

export default function EmailSenderModal({ agencyId, onClose }: EmailSenderModalProps) {
  const { t } = useBrandedText(EMAIL_SENDER_TEXT);
  const [stored, setStored] = useState<EmailSender | null>(null);
  const [form, setForm] = useState<EmailSenderForm>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadEmailSender(agencyId)
      .then((sender) => {
        setStored(sender);
        if (sender) setForm({ fromEmail: sender.from_email, server: sender.smtp_host, username: sender.smtp_username, password: '' });
      })
      .catch((loadError) => {
        console.error('Could not load the email sender:', loadError);
        setError(t.saveFailed);
      })
      .finally(() => setIsLoading(false));
  }, [agencyId, t.saveFailed]);

  const hasStoredPassword = Boolean(stored?.has_secret);
  const errors = emailSenderErrors(form, hasStoredPassword);
  const canSave = !isLoading && !isSaving && Object.keys(errors).length === 0;
  const set = (key: keyof EmailSenderForm) => (event: { target: { value: string } }) =>
    setForm((current) => ({
      ...current,
      [key]: event.target.value,
      // The user name is the address at almost every host; keep them together until changed.
      ...(key === 'fromEmail' && current.username === current.fromEmail ? { username: event.target.value } : {}),
    }));

  const save = async () => {
    if (!canSave) return;
    setIsSaving(true);
    setError(null);
    try {
      await saveEmailSender(agencyId, form);
      onClose();
    } catch (saveError) {
      console.error('Could not save the email sender:', saveError);
      setError(t.saveFailed);
      setIsSaving(false);
    }
  };

  const showError = (key: keyof EmailSenderForm) => form[key] !== '' && errors[key]
    ? <span className="mt-1 block text-xs text-red-700">{t[errors[key] as keyof typeof t]}</span>
    : null;

  return (
    <AgencyModal title={t.title} subtitle={t.body} closeLabel={t.close} onClose={onClose}
      footer={(
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>{t.cancel}</button>
          <button type="button" onClick={save} disabled={!canSave} className={primaryButton}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSaving ? t.saving : t.save}
          </button>
        </>
      )}>
      {isLoading ? (
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-stone-400" aria-hidden="true" />
      ) : (
        <div className="space-y-5">
          <p role="status" className={`rounded-2xl px-4 py-3 text-sm ${hasStoredPassword ? 'bg-emerald-50 text-emerald-900' : 'bg-stone-50 text-stone-600'}`}>
            {hasStoredPassword && stored ? fillText(t.statusOn, { address: stored.from_email }) : t.statusOff}
          </p>
          <label className="block">
            <span className={fieldLabel}>{t.fromEmail}</span>
            <input type="email" value={form.fromEmail} onChange={set('fromEmail')} autoComplete="off" className={fieldInput} />
            {showError('fromEmail')}
          </label>
          <label className="block">
            <span className={fieldLabel}>{t.server}</span>
            <input value={form.server} onChange={set('server')} placeholder="smtp.hostinger.com" autoComplete="off" className={fieldInput} />
            <span className="mt-1 block text-xs text-stone-500">{t.serverHint}</span>
            {showError('server')}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={fieldLabel}>{t.username}</span>
              <input value={form.username} onChange={set('username')} autoComplete="off" className={fieldInput} />
            </label>
            <label className="block">
              <span className={fieldLabel}>{t.password}</span>
              <input type="password" value={form.password} onChange={set('password')} autoComplete="new-password"
                placeholder={hasStoredPassword ? '••••••••' : ''} className={fieldInput} />
              {hasStoredPassword && <span className="mt-1 block text-xs text-stone-500">{t.passwordKept}</span>}
            </label>
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        </div>
      )}
    </AgencyModal>
  );
}
