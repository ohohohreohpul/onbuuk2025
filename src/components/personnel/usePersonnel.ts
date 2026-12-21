import { useCallback, useEffect, useState } from 'react';
import { loadMonth, loadOverview } from './personnelApi';
import type { MonthData, PersonnelOverview } from './personnelTypes';

type Status = 'loading' | 'ready' | 'error';

export function browserMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

/** The Team app home for one month; reload after every change. */
export function usePersonnelOverview(month: string) {
  const [overview, setOverview] = useState<PersonnelOverview | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    loadOverview(month)
      .then((loaded) => {
        if (!isCurrent) return;
        setOverview(loaded);
        setStatus('ready');
      })
      .catch((error) => {
        console.error('Personnel overview failed', error);
        if (isCurrent) setStatus('error');
      });
    return () => { isCurrent = false; };
  }, [month, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { overview, status, reload };
}

/** One employee's month (entries, change log, sign-off). */
export function useMonthData(employeeId: string, month: string) {
  const [data, setData] = useState<MonthData | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setStatus('loading');
    loadMonth(employeeId, month)
      .then((loaded) => {
        if (!isCurrent) return;
        setData(loaded);
        setStatus('ready');
      })
      .catch((error) => {
        console.error('Personnel month failed', error);
        if (isCurrent) setStatus('error');
      });
    return () => { isCurrent = false; };
  }, [employeeId, month, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { data, status, reload, setData };
}
