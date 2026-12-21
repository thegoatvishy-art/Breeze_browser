export const APP_VERSION = '0.2.0';
export const APP_BUILD_CHANNEL = 'web';
export const APP_PACKAGE_ID = 'app.breeze.browser';

export const SUPPORT_LINKS = {
  buyMeACoffee: 'https://buymeacoffee.com/thegoatvishy',
  upiId: 'thegoatvishy@ybl',
  upiPayUrl: 'upi://pay?pa=thegoatvishy@ybl&pn=Breeze%20Browser&cu=INR',
  telegramHandle: '@Breeze_browser',
  telegramUrl: 'https://t.me/Breeze_browser',
  githubUrl: 'https://github.com/thegoatvishy-art',
  releasesApiUrl: 'https://api.github.com/repos/thegoatvishy-art/breeze-browser/releases/latest',
} as const;

export interface AppReleaseInfo {
  version: string;
  releaseDate: string;
  title: string;
  summary: string;
  newFeatures: string[];
  improvements: string[];
  downloadUrl?: string;
  isPreview?: boolean;
}

export interface PersistedUpdateState {
  autoCheck: boolean;
  dismissedVersion: string;
  lastCheckedMs: number;
  availableRelease: AppReleaseInfo | null;
}

const STORAGE_KEY = 'breeze_update_state_v1';

export const CURRENT_RELEASE: AppReleaseInfo = {
  version: APP_VERSION,
  releaseDate: 'December 2026',
  title: 'Breeze Browser 0.2.0',
  summary: 'Refreshed customization, live home clock, unified Material styling, and integrated Media Grabber settings.',
  newFeatures: [
    'Live Date & Time display on the left side of the home page',
    'Redesigned Homepage customization with pinned live preview and pill controls',
    'Dynamic Colour UI toggle with 6 curated Material colour palettes',
    'Media Grabber settings integrated directly inside Download Settings',
    'Updated About hub with updates check, support options, Telegram & GitHub',
  ],
  improvements: [
    'Consistent edge-to-edge alignment across search bar, shortcuts, and favorites',
    'Pill shape layout added for shortcuts and favorite sites',
    'Unified dark and light theme styling across downloads, popups, and settings',
  ],
};

export const PREVIEW_RELEASE: AppReleaseInfo = {
  version: '0.3.0',
  releaseDate: 'Preview',
  title: 'Sample Update Window',
  summary: 'This preview shows how users will be notified on the home page whenever a new version of Breeze Browser is released.',
  newFeatures: [
    'Highlights for major new features appear right here',
    'Shows the current-to-new version transition clearly',
    'Direct button to open the release page and update',
  ],
  improvements: [
    'Users can tap Later to dismiss alerts for the current version',
    'Check anytime from Settings → About → Updates',
  ],
  downloadUrl: SUPPORT_LINKS.githubUrl,
  isPreview: true,
};

export function compareVersions(a: string, b: string): number {
  const clean = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split(/[-+]/)[0]
      .split('.')
      .map((part) => {
        const n = parseInt(part, 10);
        return Number.isFinite(n) ? n : 0;
      });
  const pa = clean(a);
  const pb = clean(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

export function isNewerVersion(candidate: string, current: string = APP_VERSION): boolean {
  return compareVersions(candidate, current) > 0;
}

export function loadUpdateState(): PersistedUpdateState {
  const defaults: PersistedUpdateState = {
    autoCheck: true,
    dismissedVersion: '',
    lastCheckedMs: 0,
    availableRelease: null,
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedUpdateState>;
    const release = parsed.availableRelease;
    const validRelease =
      release &&
      typeof release.version === 'string' &&
      !release.isPreview &&
      isNewerVersion(release.version, APP_VERSION)
        ? release
        : null;
    return {
      autoCheck: typeof parsed.autoCheck === 'boolean' ? parsed.autoCheck : true,
      dismissedVersion: typeof parsed.dismissedVersion === 'string' ? parsed.dismissedVersion : '',
      lastCheckedMs: typeof parsed.lastCheckedMs === 'number' ? parsed.lastCheckedMs : 0,
      availableRelease: validRelease,
    };
  } catch {
    return defaults;
  }
}

export function saveUpdateState(state: PersistedUpdateState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function parseReleaseNotes(body: string): { summary: string; newFeatures: string[]; improvements: string[] } {
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const newFeatures: string[] = [];
  const improvements: string[] = [];
  let section: 'features' | 'fixes' = 'features';
  let summary = '';

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (/^#{1,4}\s*/.test(line)) {
      if (lower.includes('fix') || lower.includes('improv') || lower.includes('change')) {
        section = 'fixes';
      } else {
        section = 'features';
      }
      continue;
    }
    const bulletMatch = line.match(/^[-*•]\s+(.+)/);
    if (bulletMatch) {
      const text = bulletMatch[1].replace(/[*_`]/g, '').trim();
      if (!text) continue;
      if (section === 'fixes') improvements.push(text);
      else newFeatures.push(text);
    } else if (!summary) {
      summary = line.replace(/[*_`]/g, '').trim();
    }
  }

  return {
    summary: summary || 'A newer version of Breeze Browser is ready to install.',
    newFeatures: newFeatures.length > 0 ? newFeatures.slice(0, 6) : ['Latest features and refinements included in this release'],
    improvements: improvements.slice(0, 5),
  };
}

export type UpdateCheckOutcome =
  | { status: 'update_available'; release: AppReleaseInfo }
  | { status: 'up_to_date' }
  | { status: 'unavailable' };

export async function checkForAppUpdate(): Promise<UpdateCheckOutcome> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(SUPPORT_LINKS.releasesApiUrl, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      if (res.status === 404) return { status: 'up_to_date' };
      return { status: 'unavailable' };
    }
    const data = (await res.json()) as {
      tag_name?: string;
      name?: string;
      body?: string;
      published_at?: string;
      html_url?: string;
    };
    const tag = typeof data.tag_name === 'string' ? data.tag_name.replace(/^v/i, '').trim() : '';
    if (!tag) return { status: 'up_to_date' };
    if (!isNewerVersion(tag, APP_VERSION)) {
      return { status: 'up_to_date' };
    }
    const parsed = parseReleaseNotes(typeof data.body === 'string' ? data.body : '');
    const releaseDate = data.published_at
      ? new Date(data.published_at).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })
      : 'Latest release';
    return {
      status: 'update_available',
      release: {
        version: tag,
        releaseDate,
        title: (typeof data.name === 'string' && data.name.trim()) || `Breeze Browser ${tag}`,
        summary: parsed.summary,
        newFeatures: parsed.newFeatures,
        improvements: parsed.improvements,
        downloadUrl: typeof data.html_url === 'string' ? data.html_url : SUPPORT_LINKS.githubUrl,
      },
    };
  } catch {
    return { status: 'unavailable' };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function formatLastChecked(ms: number): string {
  if (!ms) return 'Not checked yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' });
}
