#!/usr/bin/env node
/**
 * Puts every verified shop domain on the Supabase Auth redirect list, so password
 * reset and magic-link emails return to the shop's own address. New domains are
 * added by the custom-domain function; this catches up domains added before that.
 *
 *   SUPABASE_MANAGEMENT_TOKEN=sbp_... node scripts/sync-auth-redirects.mjs
 *
 * Reads domains through the linked Supabase CLI project; changes only the
 * redirect list (existing entries are kept).
 */
import { execFileSync } from 'node:child_process';

const token = process.env.SUPABASE_MANAGEMENT_TOKEN;
if (!token) {
  console.error('Set SUPABASE_MANAGEMENT_TOKEN (Supabase dashboard → Account → Access Tokens).');
  process.exit(1);
}

const run = (args) => execFileSync('npx', ['supabase', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const ref = JSON.parse(run(['projects', 'list', '-o', 'json'])).find((p) => p.linked)?.ref;
if (!ref) {
  console.error('No linked Supabase project. Run this from a linked checkout.');
  process.exit(1);
}

const query = "select domain from public.custom_domains where status = 'verified' order by domain";
const rows = JSON.parse(run(['db', 'query', '--linked', query, '-o', 'json'])).rows ?? [];
const DOMAIN = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const domains = rows.map((row) => String(row.domain).toLowerCase()).filter((domain) => DOMAIN.test(domain));

const url = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const current = await fetch(url, { headers });
if (!current.ok) {
  console.error('Could not read auth settings:', current.status, await current.text());
  process.exit(1);
}
const before = ((await current.json()).uri_allow_list ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const wanted = domains.map((domain) => `https://${domain}/**`);
const missing = wanted.filter((entry) => !before.includes(entry));

if (missing.length === 0) {
  console.log(`All ${domains.length} shop domains are already on the redirect list.`);
  process.exit(0);
}
const updated = await fetch(url, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({ uri_allow_list: [...before, ...missing].join(',') }),
});
if (!updated.ok) {
  console.error('Could not update auth settings:', updated.status, await updated.text());
  process.exit(1);
}
console.log(`Added ${missing.length} shop domain(s):\n${missing.join('\n')}`);
