import { useState } from 'react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_SEGMENT_ACTIVE, ADMIN_SEGMENT_INACTIVE, ADMIN_SEGMENTED_CONTROL, ADMIN_SECONDARY_BUTTON } from '../admin/adminUi';
import LegalModalShell from '../legal/LegalModalShell';
import DocumentsTab from './DocumentsTab';
import EmployeeDetailsForm from './EmployeeDetailsForm';
import TimeTab from './TimeTab';
import { PERSONNEL_TEXT } from './personnelText';
import type { Employee, ShopLogin } from './personnelTypes';

type Tab = 'time' | 'details' | 'documents';

interface EmployeeModalProps {
  employee: Employee | null;
  logins: ShopLogin[];
  month: string;
  onSaved: (employee: Employee) => void;
  onChanged: () => void;
  onClose: () => void;
}

/** One person: hours, details with the start checklist, documents. A new person starts on details. */
export default function EmployeeModal({ employee, logins, month, onSaved, onChanged, onClose }: EmployeeModalProps) {
  const { t } = useAdminText(PERSONNEL_TEXT);
  const [tab, setTab] = useState<Tab>(employee ? 'time' : 'details');
  const tabs: Tab[] = employee ? ['time', 'details', 'documents'] : ['details'];
  const tabLabel: Record<Tab, string> = { time: t.tabTime, details: t.tabDetails, documents: t.tabDocuments };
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
      {tab === 'time' && employee && <TimeTab employee={employee} startMonth={month} canManage onChanged={onChanged} />}
      {tab === 'details' && (
        <EmployeeDetailsForm employee={employee} logins={logins} onSaved={onSaved} onChanged={onChanged} onCancel={onClose} />
      )}
      {tab === 'documents' && employee && <DocumentsTab employee={employee} onChanged={onChanged} />}
    </LegalModalShell>
  );
}
