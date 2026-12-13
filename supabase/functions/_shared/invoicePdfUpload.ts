/** Checks the invoice PDF the browser drew before it is attached to an email. */

/** Generous for a one-page invoice with embedded fonts and XML. */
export const MAX_PDF_BYTES = 3 * 1024 * 1024;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const PDF_MAGIC = "%PDF-";

/** The base64 content when it is a PDF of acceptable size, else null. */
export function checkedPdfBase64(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const base64 = value.replace(/\s/g, "");
  if (base64.length === 0 || base64.length % 4 !== 0 || !BASE64.test(base64)) return null;
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  if ((base64.length / 4) * 3 - padding > MAX_PDF_BYTES) return null;
  try {
    return atob(base64.slice(0, 8)).startsWith(PDF_MAGIC) ? base64 : null;
  } catch {
    return null;
  }
}

export const invoiceFileName = (invoiceNumber: string): string => `${invoiceNumber.replace(/[^A-Za-z0-9-]/g, "_")}.pdf`;
