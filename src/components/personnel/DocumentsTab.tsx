import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, Trash2, Upload } from 'lucide-react';
import { useTenant } from '../../lib/tenantContext';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_INPUT, ADMIN_PRIMARY_BUTTON, ADMIN_SELECT, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import { documentsOfYear, folderYears, pickableYears } from './documentYears';
import { deleteDocument, loadDocuments, openDocument, setDocumentYear, uploadDocument } from './personnelApi';
import { errorText, formatDate } from './personnelFormat';
import { suggestedKeepUntil } from './personnelRules';
import { fill, PERSONNEL_TEXT } from './personnelText';
import { DOCUMENT_KINDS, type DocumentKind, type Employee, type PersonnelDocument } from './personnelTypes';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const LABEL = 'block text-xs font-semibold uppercase tracking-[0.12em] text-stone-500';

/** Private archive of one person (owners only), one folder per year: upload, open, move to another year, delete. */
export default function DocumentsTab({ employee, onChanged }: { employee: Employee; onChanged: () => void }) {
  const { t, locale } = useAdminText(PERSONNEL_TEXT);
  const { businessId } = useTenant();
  const [documents, setDocuments] = useState<PersonnelDocument[] | null>(null);
  const [kind, setKind] = useState<DocumentKind>('contract');
  const [keepUntil, setKeepUntil] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);

  const reload = useCallback(() => {
    loadDocuments(employee.id).then(setDocuments).catch((loadError) => setError(errorText(loadError, t)));
  }, [employee.id, t]);

  useEffect(() => { reload(); }, [reload]);

  const changeKind = (next: DocumentKind) => {
    setKind(next);
    setKeepUntil(suggestedKeepUntil(next, new Date()) ?? '');
  };

  const upload = async (file: File | undefined) => {
    if (!file || !businessId || busy) return;
    if (!ACCEPTED.includes(file.type) || file.size > MAX_BYTES) {
      setError(t.fileRule);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await uploadDocument(businessId, employee.id, file, kind, keepUntil || null, year);
      reload();
      onChanged();
    } catch (uploadError) {
      setError(errorText(uploadError, t));
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const open = async (document: PersonnelDocument) => {
    const tab = window.open('', '_blank');
    try {
      const url = await openDocument(document.file_path);
      if (tab) tab.location.href = url;
      else window.open(url, '_blank');
    } catch (openError) {
      tab?.close();
      setError(errorText(openError, t));
    }
  };

  const move = async (document: PersonnelDocument, nextYear: number) => {
    try {
      await setDocumentYear(document.id, nextYear);
      reload();
    } catch (moveError) {
      setError(errorText(moveError, t));
    }
  };

  const remove = async (document: PersonnelDocument) => {
    if (!window.confirm(fill(t.deleteConfirm, { name: document.file_name }))) return;
    try {
      await deleteDocument(document.id);
      reload();
      onChanged();
    } catch (deleteError) {
      setError(errorText(deleteError, t));
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-stone-600">{t.docsIntro}</p>
      {documents && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={t.yearLabel}>
          {folderYears(documents, currentYear).map((option) => (
            <button key={option} type="button" role="tab" aria-selected={year === option} onClick={() => setYear(option)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium tabular-nums transition ${year === option ? 'bg-[#1A1714] text-white' : 'bg-white/70 text-stone-600 ring-1 ring-inset ring-stone-900/[0.06] hover:bg-white'}`}>
              {option} <span className={year === option ? 'text-white/60' : 'text-stone-400'}>{documentsOfYear(documents, option).length}</span>
            </button>
          ))}
        </div>
      )}
      {documents && documentsOfYear(documents, year).length === 0 && (
        <p className="rounded-xl bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">{documents.length === 0 ? t.noDocs : t.noDocsYear}</p>
      )}
      {documents && documentsOfYear(documents, year).length > 0 && (
        <ul className="divide-y divide-stone-900/[0.06] rounded-2xl ring-1 ring-stone-200">
          {documentsOfYear(documents, year).map((document) => (
            <li key={document.id} className="flex items-center gap-3 px-4 py-3">
              <FileText className="h-5 w-5 shrink-0 text-stone-400" strokeWidth={1.6} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#1A1714]">{document.file_name}</p>
                <p className="truncate text-xs text-stone-500">
                  {[t[`kind_${document.kind}`], formatDate(document.uploaded_at, locale), document.keep_until ? `${t.keepUntil} ${formatDate(document.keep_until, locale)}` : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              <select aria-label={`${t.yearMove}: ${document.file_name}`} title={t.yearMove} value={document.doc_year}
                onChange={(e) => move(document, Number(e.target.value))}
                className="rounded-lg bg-transparent px-1.5 py-1 text-xs tabular-nums text-stone-500 hover:bg-stone-100">
                {pickableYears(currentYear).map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
              <button type="button" onClick={() => open(document)} className={ADMIN_TERTIARY_BUTTON} aria-label={`${t.open}: ${document.file_name}`}>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => remove(document)} className={ADMIN_TERTIARY_BUTTON} aria-label={`${t.delete}: ${document.file_name}`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-4 rounded-2xl bg-white/60 p-4 ring-1 ring-stone-200 sm:grid-cols-3">
        <label className="block"><span className={LABEL}>{t.yearLabel}</span>
          <select className={`${ADMIN_SELECT} mt-1.5`} value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {pickableYears(currentYear).map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label className="block"><span className={LABEL}>{t.docKind}</span>
          <select className={`${ADMIN_SELECT} mt-1.5`} value={kind} onChange={(e) => changeKind(e.target.value as DocumentKind)}>
            {DOCUMENT_KINDS.map((option) => <option key={option} value={option}>{t[`kind_${option}`]}</option>)}
          </select>
        </label>
        <label className="block"><span className={LABEL}>{t.keepUntil}</span>
          <input type="date" className={`${ADMIN_INPUT} mt-1.5`} value={keepUntil} onChange={(e) => setKeepUntil(e.target.value)} />
          <span className="mt-1.5 block text-xs text-stone-500">{t.keepHint}</span>
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
          <input ref={fileInput} type="file" accept={ACCEPTED.join(',')} className="sr-only" id={`personnel-file-${employee.id}`}
            onChange={(e) => upload(e.target.files?.[0])} />
          <label htmlFor={`personnel-file-${employee.id}`} className={`${ADMIN_PRIMARY_BUTTON} cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
            <Upload className="h-4 w-4" aria-hidden="true" />{busy ? t.uploading : t.upload}
          </label>
          <span className="text-xs text-stone-500">{t.fileRule}</span>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
