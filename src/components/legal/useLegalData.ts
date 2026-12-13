import { useCallback, useEffect, useState } from 'react';
import { loadLegalProfile, loadLegalVersions, loadShopBaseUrl, type LegalVersion } from '../../lib/legal/legalApi';
import type { LegalProfile } from '../../lib/legal/legalProfile';

interface LegalData {
  profile: LegalProfile | null;
  versions: LegalVersion[];
  baseUrl: string | null;
  status: 'loading' | 'ready' | 'error';
  reload: () => void;
  setProfile: (profile: LegalProfile) => void;
}

/** Loads the shop's answers, all text versions and its public address together. */
export function useLegalData(businessId: string | null): LegalData {
  const [profile, setProfile] = useState<LegalProfile | null>(null);
  const [versions, setVersions] = useState<LegalVersion[]>([]);
  const [baseUrl, setBaseUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<LegalData['status']>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!businessId) return;
    let isCurrent = true;
    Promise.all([loadLegalProfile(businessId), loadLegalVersions(businessId), loadShopBaseUrl(businessId)])
      .then(([loadedProfile, loadedVersions, loadedBaseUrl]) => {
        if (!isCurrent) return;
        setProfile(loadedProfile);
        setVersions(loadedVersions);
        setBaseUrl(loadedBaseUrl);
        setStatus('ready');
      })
      .catch(() => {
        if (isCurrent) setStatus('error');
      });
    return () => { isCurrent = false; };
  }, [businessId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { profile, versions, baseUrl, status, reload, setProfile };
}
