import { useState } from 'react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_SEGMENT_ACTIVE, ADMIN_SEGMENT_INACTIVE, ADMIN_SEGMENTED_CONTROL, ADMIN_SECONDARY_BUTTON } from '../admin/adminUi';
import LegalModalShell from '../legal/LegalModalShell';
import DocumentsTab from './DocumentsTab';
import EmployeeDetailsForm from './EmployeeDetailsForm';
import { PERSONNEL_TEXT } from './personnelText';
import type { Employee } from './personnelTypes';

type Tab = 'details' | 'documents';

interface EmployeeModalProps {
  employee: Employee | null;
  confirmAdd: (adding: number) => boolean;
  onSaved: (employee: Employee) => void;
  onChanged: () => void;
  onClose: () => void;
}

/** One person: the documents archive (by year) and the details. A new person starts on details. */
export default function EmployeeModal({ employee, confirmAdd, onSaved, onChanged, onClose }: EmployeeModalProps) {
  const { t } = useAdminText(PERSONNEL_TEXT);
  const [tab, setTab] = useState<Tab>(employee ? 'documents' : 'details');
  const tabs: Tab[] = employee ? ['documents', 'details'] : ['details'];
  const tabLabel: Record<Tab, string> = { details: t.tabDetails, documents: t.tabDocuments };
  const closeButton = <button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON}>{t.close}</button>;

  return (
    <LegalModalShell title={employee?.full_name ?? t.newPerson} subtitle={employee?.job_title ?? undefined}
      closeLabel={t.close} onClose={onClose} footer={tab === 'details' ? null : closeButton}>
      {tabs.length > 1 && (
        <div className={`${ADMIN_SEGMENTED_CONTROL} mb-5`} role="tablist">
          {tabs.map((option) => (
            <button key={option} type="button" role="tab" aria-selected={tab === option} onClick={() => setTab(option)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${tab === option ? ADMIN_SEGMENT_ACTIVE : ADMIN_SEGMENT_INACTIVE}`}>
              {tabLabel[option]}
            </button>
          ))}
        </div>
      )}
      {tab === 'details' && (
        <EmployeeDetailsForm employee={employee} confirmAdd={confirmAdd} onSaved={onSaved} onChanged={onChanged} onCancel={onClose} />
      )}
      {tab === 'documents' && employee && <DocumentsTab employee={employee} onChanged={onChanged} />}
    </LegalModalShell>
  );
}
