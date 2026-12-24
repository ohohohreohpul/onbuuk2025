import { useState } from 'react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_SEGMENT_ACTIVE, ADMIN_SEGMENT_INACTIVE, ADMIN_SEGMENTED_CONTROL, ADMIN_SECONDARY_BUTTON } from '../admin/adminUi';
import LegalModalShell from '../legal/LegalModalShell';
import BookableTab from './BookableTab';
import DocumentsTab from './DocumentsTab';
import EmployeeDetailsForm from './EmployeeDetailsForm';
import PinCard from './PinCard';
import TimeTab from './TimeTab';
import { PERSONNEL_TEXT } from './personnelText';
import type { Employee, ShopLogin } from './personnelTypes';
import { STAFF_TOOLS_TEXT } from './staffToolsText';

type Tab = 'time' | 'details' | 'bookable' | 'documents';

interface EmployeeModalProps {
  employee: Employee | null;
  logins: ShopLogin[];
  month: string;
  confirmAdd: (adding: number) => boolean;
  onSaved: (employee: Employee) => void;
  onChanged: () => void;
  onClose: () => void;
}

/** One person: hours, details with the start checklist, documents. A new person starts on details. */
export default function EmployeeModal({ employee, logins, month, confirmAdd, onSaved, onChanged, onClose }: EmployeeModalProps) {
  const { t } = useAdminText(PERSONNEL_TEXT);
  const { t: tools } = useAdminText(STAFF_TOOLS_TEXT);
  const [tab, setTab] = useState<Tab>(employee ? 'time' : 'details');
  const tabs: Tab[] = employee ? ['time', 'details', 'bookable', 'documents'] : ['details'];
  const tabLabel: Record<Tab, string> = { time: t.tabTime, details: t.tabDetails, bookable: tools.tabBookable, documents: t.tabDocuments };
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
      {tab === 'time' && employee && (
        <>
          {!employee.archived_at && <PinCard employee={employee} onChanged={onChanged} />}
          <TimeTab employee={employee} startMonth={month} canManage onChanged={onChanged} />
        </>
      )}
      {tab === 'details' && (
        <EmployeeDetailsForm employee={employee} logins={logins} confirmAdd={confirmAdd} onSaved={onSaved} onChanged={onChanged} onCancel={onClose} />
      )}
      {tab === 'bookable' && employee && <BookableTab employee={employee} onChanged={onChanged} />}
      {tab === 'documents' && employee && <DocumentsTab employee={employee} onChanged={onChanged} />}
    </LegalModalShell>
  );
}
