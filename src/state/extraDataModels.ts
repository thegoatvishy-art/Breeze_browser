// Ported from android/app/src/main/java/com/vish/browser/data/ExtraDataModels.kt & LocalStore.kt

export interface BookmarkEntry {
  id: string;
  title: string;
  url: string;
  folder: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  timestampMs: number;
}

export interface SavedPageEntry {
  id: string;
  title: string;
  url: string;
  contentHtml: string;
  timestampMs: number;
}

export interface DownloadEntry {
  id: string;
  fileName: string;
  url: string;
  mimeType: string;
  status: string;
  timestampMs: number;
  downloadedBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  filePath: string;
  scheduledAtMs: number;
  resumable?: boolean;
  scheduleTime?: string;
  partsProgress?: number[];
  replaceExisting?: boolean;
  sourceUrl?: string;
  customParts?: number;
  speedLimitMB?: number;
  retryOverride?: number;
  fileExt?: string;
}

export interface NewDownloadOptions {
  basePath?: string;
  customParts?: number;
  speedLimitMB?: number;
  retryOverride?: number;
  startPaused?: boolean;
  estBytes?: number;
  resumable?: boolean;
  fileExt?: string;
  scheduleTime?: string;
}

export interface PendingDownloadRequest {
  url: string;
  suggestedName: string;
  mimeType: string;
  destinationSubdir: string;
}

export interface UserScriptEntry {
  id: string;
  name: string;
  matchPattern: string;
  jsCode: string;
  enabled: boolean;
}

export interface CustomSearchEngine {
  id: string;
  name: string;
  urlTemplate: string;
}

export type PermissionMode = 'ask' | 'allow' | 'block';

export type SiteSettingKey =
  | 'text_size'
  | 'user_agent'
  | 'desktop_site'
  | 'images'
  | 'ad_blocking'
  | 'microphone'
  | 'camera'
  | 'clipboard'
  | 'open_app'
  | 'page_redirection'
  | 'location'
  | 'javascript'
  | 'go_back_no_reload';

export interface SiteExceptionEntry {
  id: string;
  settingKey: SiteSettingKey;
  host: string;
  value: string; // e.g. 'allow' | 'block' | 'ask' | 'on' | 'off' | '120' | 'windows_chrome'
}

export interface SiteConfig {
  host: string;
  javascriptEnabled?: boolean;
  blockImages?: boolean;
  adBlockEnabled?: boolean;
  desktopMode?: boolean;
  textSizePercent?: number;
  userAgentPreset?: string;
  micMode?: PermissionMode;
  cameraMode?: PermissionMode;
  clipboardAllowed?: boolean;
  openAppMode?: PermissionMode;
  pageRedirectionAllowed?: boolean;
  locationMode?: PermissionMode;
  cookiesAllowed?: boolean;
  popupsAllowed?: boolean;
  goBackWithoutReload?: boolean;
}

export interface BlockedElementRule {
  id: string;
  host: string;
  cssSelector: string;
  createdAtMs: number;
}

export interface FilterSubscription {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  ruleCount: number;
  lastUpdatedMs: number;
}

export interface ToolbarGestureMapping {
  buttonId: string;
  longPressAction: string;
  swipeAction: string;
}

export interface SavedTabState {
  title: string;
  url: string;
  isHome: boolean;
  isDesktopMode: boolean;
  pinned?: boolean;
  groupId?: string | null;
}

export interface TabGroup {
  id: string;
  name: string;
  color: string;
  incognito: boolean;
  collapsed: boolean;
}

export interface ArchivedTabEntry {
  id: string;
  title: string;
  url: string;
  isHome: boolean;
  isIncognito: boolean;
  isDesktopMode: boolean;
  archivedAtMs: number;
}

export interface ArchivedTabGroup {
  id: string;
  name: string;
  color: string;
  incognito: boolean;
  tabs: ArchivedTabEntry[];
  archivedAtMs: number;
}

export const TAB_GROUP_COLORS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: 'Slate Blue', hex: '#60a5fa' },
  { name: 'Muted Cyan', hex: '#22d3ee' },
  { name: 'Sage Green', hex: '#34d399' },
  { name: 'Warm Sand', hex: '#fbbf24' },
  { name: 'Soft Rose', hex: '#fb7185' },
  { name: 'Dusty Violet', hex: '#a78bfa' },
];

export interface SavedCredential {
  id: string;
  host: string;
  username: string;
  password: string;
  updatedAtMs: number;
}

export interface KeyboardShortcutMapping {
  actionId: string;
  key: string; // normalized browser key e.g. 't', 'w', 'ArrowLeft', ','
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
}

export interface BrowserTab {
  id: number;
  title: string;
  url: string;
  isHome: boolean;
  isIncognito: boolean;
  isDesktopMode: boolean;
  isLoading: boolean;
  progress: number;
  canGoBack: boolean;
  canGoForward: boolean;
  navHistory: string[];
  navIndex: number;
  readerMode?: boolean;
  savedPageId?: string;
  pinned?: boolean;
  groupId?: string | null;
}

export const DEFAULT_FILTER_SUBSCRIPTIONS: FilterSubscription[] = [
  {
    id: 'easylist',
    name: 'EasyList',
    url: 'https://easylist.to/easylist/easylist.txt',
    enabled: true,
    ruleCount: 0,
    lastUpdatedMs: 0,
  },
  {
    id: 'easylist_privacy',
    name: 'EasyList Privacy',
    url: 'https://easylist.to/easylist/easyprivacy.txt',
    enabled: true,
    ruleCount: 0,
    lastUpdatedMs: 0,
  },
  {
    id: 'easylist_warnings',
    name: 'EasyList Warning Removal',
    url: 'https://easylist.to/easylist/fanboy-annoyance.txt',
    enabled: false,
    ruleCount: 0,
    lastUpdatedMs: 0,
  },
];

export const DEFAULT_TOOLBAR_GESTURES: ToolbarGestureMapping[] = [
  { buttonId: 'back', longPressAction: 'history', swipeAction: 'none' },
  { buttonId: 'forward', longPressAction: 'history', swipeAction: 'none' },
  { buttonId: 'home', longPressAction: 'new_tab', swipeAction: 'tab_switcher' },
  { buttonId: 'tabs', longPressAction: 'new_tab', swipeAction: 'prev_tab' },
  { buttonId: 'menu', longPressAction: 'settings', swipeAction: 'next_tab' },
];

export const TOOLBAR_GESTURE_ACTIONS: Array<[string, string]> = [
  ['none', 'None'],
  ['reload', 'Reload page'],
  ['new_tab', 'New tab'],
  ['close_tab', 'Close tab'],
  ['tab_switcher', 'Tab switcher'],
  ['prev_tab', 'Previous tab'],
  ['next_tab', 'Next tab'],
  ['history', 'History'],
  ['bookmarks', 'Bookmarks'],
  ['downloads', 'Downloads'],
  ['settings', 'Settings'],
  ['find', 'Find in page'],
  ['home', 'Go Home'],
  ['omnibox', 'Open search'],
];

export const KEYBOARD_SHORTCUT_ACTIONS: Array<[string, string]> = [
  ['new_tab', 'New tab'],
  ['close_tab', 'Close tab'],
  ['reload', 'Reload page'],
  ['omnibox', 'Open search / address bar'],
  ['find', 'Find in page'],
  ['back', 'Go back'],
  ['forward', 'Go forward'],
  ['home', 'Go home'],
  ['history', 'History'],
  ['bookmarks', 'Bookmarks'],
  ['downloads', 'Downloads'],
  ['settings', 'Settings'],
  ['tab_switcher', 'Tab switcher'],
  ['desktop_site', 'Toggle desktop site'],
  ['night_mode', 'Toggle night mode'],
];

export const DEFAULT_KEYBOARD_SHORTCUTS: KeyboardShortcutMapping[] = [
  { actionId: 'new_tab', key: 't', ctrl: true, alt: false, shift: false },
  { actionId: 'close_tab', key: 'w', ctrl: true, alt: false, shift: false },
  { actionId: 'reload', key: 'r', ctrl: true, alt: false, shift: false },
  { actionId: 'omnibox', key: 'l', ctrl: true, alt: false, shift: false },
  { actionId: 'find', key: 'f', ctrl: true, alt: false, shift: false },
  { actionId: 'history', key: 'h', ctrl: true, alt: false, shift: false },
  { actionId: 'bookmarks', key: 'b', ctrl: true, alt: false, shift: false },
  { actionId: 'downloads', key: 'j', ctrl: true, alt: false, shift: false },
  { actionId: 'settings', key: ',', ctrl: true, alt: false, shift: false },
  { actionId: 'back', key: 'ArrowLeft', ctrl: false, alt: true, shift: false },
  { actionId: 'forward', key: 'ArrowRight', ctrl: false, alt: true, shift: false },
];

export function formatShortcutCombo(m: KeyboardShortcutMapping): string {
  const parts: string[] = [];
  if (m.ctrl) parts.push('Ctrl');
  if (m.alt) parts.push('Alt');
  if (m.shift) parts.push('Shift');
  const displayKey =
    m.key === 'ArrowLeft'
      ? '←'
      : m.key === 'ArrowRight'
        ? '→'
        : m.key.length === 1
          ? m.key.toUpperCase()
          : m.key;
  parts.push(displayKey);
  return parts.join(' + ');
}

export enum BrowserRoute {
  BROWSER = 'BROWSER',
  LIBRARY_BOOKMARKS = 'LIBRARY_BOOKMARKS',
  LIBRARY_HISTORY = 'LIBRARY_HISTORY',
  LIBRARY_SAVED = 'LIBRARY_SAVED',
  DOWNLOADS = 'DOWNLOADS',
  SETTINGS_HOME = 'SETTINGS_HOME',
  SETTINGS_GENERAL = 'SETTINGS_GENERAL',
  SETTINGS_ADBLOCK = 'SETTINGS_ADBLOCK',
  SETTINGS_TOOLBARS = 'SETTINGS_TOOLBARS',
  SETTINGS_TABS = 'SETTINGS_TABS',
  SETTINGS_SEARCH = 'SETTINGS_SEARCH',
  SETTINGS_NIGHT_MODE = 'SETTINGS_NIGHT_MODE',
  SETTINGS_USER_AGENT = 'SETTINGS_USER_AGENT',
  SETTINGS_CUSTOMIZATION = 'SETTINGS_CUSTOMIZATION',
  SETTINGS_HOMEPAGE = 'SETTINGS_HOMEPAGE',
  SETTINGS_CUSTOMIZE_MENU = 'SETTINGS_CUSTOMIZE_MENU',
  SETTINGS_CONTEXT_MENU = 'SETTINGS_CONTEXT_MENU',
  SETTINGS_READER_MODE = 'SETTINGS_READER_MODE',
  SETTINGS_GESTURES = 'SETTINGS_GESTURES',
  SETTINGS_KEYBOARD_SHORTCUTS = 'SETTINGS_KEYBOARD_SHORTCUTS',
  SETTINGS_DOWNLOADS = 'SETTINGS_DOWNLOADS',
  SETTINGS_PRIVACY = 'SETTINGS_PRIVACY',
  SETTINGS_SITE_CONFIG = 'SETTINGS_SITE_CONFIG',
  SETTINGS_PASSWORDS = 'SETTINGS_PASSWORDS',
  SETTINGS_BACKUP = 'SETTINGS_BACKUP',
  SETTINGS_DATA_SAVER = 'SETTINGS_DATA_SAVER',
  SETTINGS_ADVANCED = 'SETTINGS_ADVANCED',
  SETTINGS_SCRIPTS = 'SETTINGS_SCRIPTS',
  SETTINGS_ABOUT = 'SETTINGS_ABOUT',
  SETTINGS_UPDATES = 'SETTINGS_UPDATES',
}
