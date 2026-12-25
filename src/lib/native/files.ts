import { isNativeApp } from './platform';

/**
 * Files the admin makes (PDFs, CSV exports, print pages) and files it opens (signed links).
 *
 * Browsers open a new tab or download. The iOS web view can do neither with blob: links,
 * so the app writes the file to its cache and shows the share sheet instead
 * (Save to Files, Print, AirDrop, Mail) and opens remote files in an in-app browser.
 */

const REVOKE_AFTER_MS = 60_000;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file.'));
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.readAsDataURL(blob);
  });
}

/** Keeps a file name safe for the device's cache folder. */
export const safeFileName = (name: string): string =>
  name.replace(/[/\\?%*:|"<>]/g, '-').replace(/\s+/g, ' ').trim() || 'document';

async function shareOnDevice(blob: Blob, fileName: string): Promise<void> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: safeFileName(fileName),
    data: await blobToBase64(blob),
    directory: Directory.Cache,
  });
  await Share.share({ title: fileName, files: [uri] });
}

/** Shows a file the app just made: a new tab in browsers, the share sheet in the app. */
export async function openBlob(blob: Blob, fileName: string): Promise<void> {
  if (isNativeApp()) return shareOnDevice(blob, fileName);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}

/** Saves a file the app just made: a download in browsers, the share sheet in the app. */
export async function downloadBlob(blob: Blob, fileName: string): Promise<void> {
  if (isNativeApp()) return shareOnDevice(blob, fileName);
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}

/** Opens a web address (e.g. a signed document link) in an in-app browser or a new tab. */
export async function openUrl(url: string): Promise<void> {
  if (isNativeApp()) {
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({ url });
    return;
  }
  window.open(url, '_blank', 'noopener');
}

/**
 * Opens a file whose address is still being fetched. Browsers block pop-ups that open
 * after an await, so the tab opens first and is pointed at the file when it is ready.
 */
export async function openUrlWhenReady(load: () => Promise<string>): Promise<void> {
  if (isNativeApp()) return openUrl(await load());
  const tab = window.open('', '_blank');
  try {
    const url = await load();
    if (tab) tab.location.href = url;
    else window.open(url, '_blank');
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/** Same as openUrlWhenReady, for a file made in the page (e.g. a PDF preview). */
export async function openBlobWhenReady(load: () => Promise<Blob>, fileName: string): Promise<void> {
  if (isNativeApp()) return shareOnDevice(await load(), fileName);
  const tab = window.open('', '_blank');
  try {
    const url = URL.createObjectURL(await load());
    if (tab) tab.location.href = url;
    else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
