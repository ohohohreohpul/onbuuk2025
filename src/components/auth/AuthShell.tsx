import type { ReactNode } from 'react';
import { BRAND_LOGO, BRAND_NAME } from '@/lib/brand';
import { brandInitials } from '@/lib/shopBrand';
import { useTenant } from '../../lib/tenantContext';

/**
 * The one frame of every sign-in page (login, forgot password, link landing):
 * warm page, rounded glass card, and the name of whoever's address this is
 * (agency, shop, or the platform). Same look as the admin.
 */
export function AuthBrand() {
  const { hostKind, businessName, brand } = useTenant();
  if (hostKind === 'agency' && brand) {
    return brand.logo_url ? (
      <img src={brand.logo_url} alt={brand.name} className="mx-auto h-10 w-auto max-w-[200px] object-contain" />
    ) : (
      <span className="flex items-center justify-center gap-2.5">
        <span aria-hidden="true" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ backgroundColor: brand.primary_color }}>
          {brandInitials(brand.name)}
        </span>
        <span className="text-lg font-semibold text-[#1A1714]">{brand.name}</span>
      </span>
    );
  }
  if (hostKind === 'shop') return <p className="text-center text-lg font-semibold text-[#1A1714]">{businessName}</p>;
  return <img src={BRAND_LOGO} alt={BRAND_NAME} className="mx-auto h-10 object-contain" />;
}

interface AuthShellProps {
  title: string;
  subtitle?: ReactNode;
  /** Small icon above the title (stone, never a coloured badge). */
  icon?: ReactNode;
  children?: ReactNode;
  /** Link or button above the card (e.g. back). */
  above?: ReactNode;
}

export default function AuthShell({ title, subtitle, icon, children, above }: AuthShellProps) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F6F3EE] px-4 py-10">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#A09990]/15 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-[#1A1714]/[0.06] blur-3xl" aria-hidden="true" />
      <div className="relative w-full max-w-md motion-safe:animate-[authIn_420ms_cubic-bezier(0.16,1,0.3,1)]">
        {above && <div className="mb-4">{above}</div>}
        <section className="rounded-3xl border border-white/70 bg-white/75 p-8 shadow-[0_24px_60px_-24px_rgba(26,23,20,0.22)] backdrop-blur-xl sm:p-10">
          <div className="mb-8"><AuthBrand /></div>
          {icon && (
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-900/[0.05] text-stone-700">{icon}</div>
          )}
          <h1 className="text-center text-2xl font-semibold tracking-tight text-[#1A1714]">{title}</h1>
          {subtitle && <p className="mt-2 text-center text-sm leading-6 text-stone-500">{subtitle}</p>}
          {children && <div className="mt-8">{children}</div>}
        </section>
      </div>
    </main>
  );
}

/** Shared field / button looks for the sign-in pages. */
export const AUTH_INPUT = 'h-12 w-full rounded-xl border border-stone-200 bg-white/80 px-4 text-[15px] text-[#1A1714] outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-stone-400 focus:ring-4 focus:ring-stone-900/[0.06]';
export const AUTH_PRIMARY = 'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1A1714] text-[15px] font-medium text-white transition hover:bg-black active:scale-[0.99] disabled:opacity-60';
export const AUTH_LINK = 'font-medium text-[#1A1714] underline-offset-4 hover:underline';
export const AUTH_ERROR = 'mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700';
