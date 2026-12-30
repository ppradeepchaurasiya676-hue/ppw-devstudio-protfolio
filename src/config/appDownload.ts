const rawEnvApkUrl = (import.meta.env.VITE_APP_APK_URL ?? '').trim();

/**
 * Configure your real Android APK download URL here (or via VITE_APP_APK_URL).
 * Examples:
 *   - Hosted in public folder: '/downloads/ppw-devstudio.apk'
 *   - Externally hosted HTTPS URL: 'https://your-host.com/ppw-devstudio.apk'
 *
 * Leave empty until the real APK file is uploaded — no fake download is triggered.
 */
const CONFIGURED_APK_URL = '';

export function isSafeApkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const resolvedUrl = rawEnvApkUrl || CONFIGURED_APK_URL;

export const APP_DOWNLOAD_CONFIG = {
  appName: 'PPW DevStudio',
  appSubtitle: 'Official Android App',
  heading: 'Download Our App',
  description:
    'Explore our web development portfolio, browse live projects, check services, and send project inquiries directly from your Android device.',
  apkUrl: isSafeApkUrl(resolvedUrl) ? resolvedUrl : '',
  apkFileName: 'PPW-DevStudio.apk',
  storageKey: 'ppw_app_download_popup_seen_v1',
};
