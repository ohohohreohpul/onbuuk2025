import { describe, expect, it } from 'vitest';
import { SUITE_APPS } from '../apps';
import { buildSuiteAppsManifest } from '../suiteAppsManifest';

describe('suite apps manifest (read by the E-Rechnung app menu)', () => {
  it('lists every app of the registry, in order', () => {
    expect(buildSuiteAppsManifest().apps.map((app) => app.key)).toEqual(SUITE_APPS.map((app) => app.key));
  });

  it('gives every app a label and hint in all three languages and an icon', () => {
    for (const app of buildSuiteAppsManifest().apps) {
      expect(app.icon).toBeTruthy();
      for (const lang of ['de', 'en', 'th'] as const) {
        expect(app.label[lang], `${app.key} label ${lang}`).toBeTruthy();
        expect(app.hint[lang], `${app.key} hint ${lang}`).toBeTruthy();
      }
    }
  });

  it('never carries the platform name (white label)', () => {
    expect(JSON.stringify(buildSuiteAppsManifest())).not.toMatch(/zenno/i);
  });
});
