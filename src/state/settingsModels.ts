// Ported from android/app/src/main/java/com/vish/browser/state/SettingsModels.kt

export enum ThemeMode {
  SYSTEM = 'system',
  LIGHT = 'light',
  DARK = 'dark',
}

export const THEME_MODE_LABELS: Record<ThemeMode, string> = {
  [ThemeMode.SYSTEM]: 'Follow system',
  [ThemeMode.LIGHT]: 'Day mode',
  [ThemeMode.DARK]: 'Night mode',
};

export type MaterialColorPalette =
  | 'lavender'
  | 'violet'
  | 'ocean'
  | 'mint'
  | 'peach'
  | 'rose';

export interface MaterialPaletteMeta {
  id: MaterialColorPalette;
  label: string;
  primaryDark: string;
  containerDark: string;
  surfaceDark: string;
  primaryLight: string;
  containerLight: string;
  surfaceLight: string;
}

export const MATERIAL_COLOR_PALETTES: readonly MaterialPaletteMeta[] = [
  {
    id: 'lavender',
    label: 'Lavender',
    primaryDark: '#9ea4e8',
    containerDark: '#282a3d',
    surfaceDark: '#1b1b24',
    primaryLight: '#4b63b8',
    containerLight: '#e4e8fa',
    surfaceLight: '#f6f7fd',
  },
  {
    id: 'violet',
    label: 'Violet',
    primaryDark: '#c5a5ff',
    containerDark: '#33264d',
    surfaceDark: '#1a1524',
    primaryLight: '#6750a4',
    containerLight: '#ece3ff',
    surfaceLight: '#faf6ff',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    primaryDark: '#7ec8ff',
    containerDark: '#17344a',
    surfaceDark: '#111a24',
    primaryLight: '#0061a4',
    containerLight: '#d6ebff',
    surfaceLight: '#f3f9ff',
  },
  {
    id: 'mint',
    label: 'Mint',
    primaryDark: '#6ee0b4',
    containerDark: '#14382d',
    surfaceDark: '#111d1a',
    primaryLight: '#0d6f52',
    containerLight: '#d1f3e6',
    surfaceLight: '#f2fbf7',
  },
  {
    id: 'peach',
    label: 'Peach',
    primaryDark: '#ffb593',
    containerDark: '#3f261c',
    surfaceDark: '#1f1613',
    primaryLight: '#9e4520',
    containerLight: '#ffe4d8',
    surfaceLight: '#fff7f3',
  },
  {
    id: 'rose',
    label: 'Rose',
    primaryDark: '#ffaed2',
    containerDark: '#412134',
    surfaceDark: '#1e141a',
    primaryLight: '#9c3466',
    containerLight: '#ffe0ef',
    surfaceLight: '#fff5fa',
  },
];

export function getMaterialPaletteMeta(id: string): MaterialPaletteMeta {
  return MATERIAL_COLOR_PALETTES.find((p) => p.id === id) ?? MATERIAL_COLOR_PALETTES[0];
}

export enum DuplicatePolicy {
  ALWAYS_ASK = 'always_ask',
  ADD_DUPLICATE = 'add_duplicate',
  OVERWRITE = 'overwrite',
}

export const DUPLICATE_POLICY_LABELS: Record<DuplicatePolicy, string> = {
  [DuplicatePolicy.ALWAYS_ASK]: 'Always ask',
  [DuplicatePolicy.ADD_DUPLICATE]: 'Add a duplicate',
  [DuplicatePolicy.OVERWRITE]: 'Overwrite existing file',
};

export enum StartupBehavior {
  DONT_RESTORE = 'dont_restore',
  RESTORE_TABS = 'restore_tabs',
}

export enum ToolbarUiMode {
  SANDWICH = 'sandwich',
  TOOLBAR_AT_TOP = 'toolbar_at_top',
  TOOLBAR_AT_BOTTOM = 'toolbar_at_bottom',
  TWO_ROW_TOOLBAR = 'two_row_toolbar',
}

export const TOOLBAR_UI_MODE_LABELS: Record<ToolbarUiMode, string> = {
  [ToolbarUiMode.SANDWICH]: 'Sandwich',
  [ToolbarUiMode.TOOLBAR_AT_TOP]: 'Toolbar at top',
  [ToolbarUiMode.TOOLBAR_AT_BOTTOM]: 'Toolbar at bottom',
  [ToolbarUiMode.TWO_ROW_TOOLBAR]: 'Two-row toolbar',
};

export enum UrlFieldContent {
  TITLE = 'title',
  URL = 'url',
  DOMAIN = 'domain',
}

export const URL_FIELD_CONTENT_LABELS: Record<UrlFieldContent, string> = {
  [UrlFieldContent.TITLE]: 'Title',
  [UrlFieldContent.URL]: 'URL',
  [UrlFieldContent.DOMAIN]: 'Domain',
};

export enum OrientationMode {
  SYSTEM = 'system',
  PORTRAIT = 'portrait',
  LANDSCAPE = 'landscape',
}

export const ORIENTATION_MODE_LABELS: Record<OrientationMode, string> = {
  [OrientationMode.SYSTEM]: 'System',
  [OrientationMode.PORTRAIT]: 'Portrait',
  [OrientationMode.LANDSCAPE]: 'Landscape',
};

export enum SearchEngineOption {
  BRAVE = 'brave',
  DUCKDUCKGO = 'duck_duck_go',
  GOOGLE = 'google',
  STARTPAGE = 'startpage',
  BING = 'bing',
  YAHOO = 'yahoo',
}

export interface SearchEngineMeta {
  wire: SearchEngineOption;
  label: string;
  code: string;
  urlTemplate: string;
}

export const SEARCH_ENGINES: readonly SearchEngineMeta[] = [
  { wire: SearchEngineOption.BRAVE, label: 'Brave', code: 'br', urlTemplate: 'https://search.brave.com/search?q=%s' },
  { wire: SearchEngineOption.DUCKDUCKGO, label: 'DuckDuckGo', code: 'dd', urlTemplate: 'https://duckduckgo.com/?q=%s' },
  { wire: SearchEngineOption.GOOGLE, label: 'Google', code: 'gg', urlTemplate: 'https://www.google.com/search?q=%s' },
  { wire: SearchEngineOption.STARTPAGE, label: 'Startpage', code: 'sp', urlTemplate: 'https://www.startpage.com/do/search?query=%s' },
  { wire: SearchEngineOption.BING, label: 'Bing', code: 'bn', urlTemplate: 'https://www.bing.com/search?q=%s' },
  { wire: SearchEngineOption.YAHOO, label: 'Yahoo', code: 'yh', urlTemplate: 'https://search.yahoo.com/search?p=%s' },
];

export function getSearchEngineMeta(wire: string): SearchEngineMeta {
  return SEARCH_ENGINES.find((e) => e.wire === wire) ?? SEARCH_ENGINES[2]; // default Google
}

export function formatSearchQuery(engine: SearchEngineMeta, query: string): string {
  return engine.urlTemplate.replace('%s', encodeURIComponent(query));
}

export enum UserAgentPreset {
  DEFAULT = 'default',
  ANDROID_PHONE = 'android_phone',
  ANDROID_TABLET = 'android_tablet',
  WINDOWS_CHROME = 'windows_chrome',
  MAC_OS = 'mac_os',
  IPHONE = 'i_phone',
  IPAD = 'i_pad',
}

export interface UserAgentMeta {
  wire: UserAgentPreset;
  label: string;
  uaString: string | null;
}

export const USER_AGENT_PRESETS: readonly UserAgentMeta[] = [
  { wire: UserAgentPreset.DEFAULT, label: 'Default', uaString: null },
  {
    wire: UserAgentPreset.ANDROID_PHONE,
    label: 'Android (Phone)',
    uaString: 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  },
  {
    wire: UserAgentPreset.ANDROID_TABLET,
    label: 'Android (Tablet)',
    uaString: 'Mozilla/5.0 (Linux; Android 14; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
  {
    wire: UserAgentPreset.WINDOWS_CHROME,
    label: 'Windows (Chrome)',
    uaString: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
  {
    wire: UserAgentPreset.MAC_OS,
    label: 'macOS',
    uaString: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  },
  {
    wire: UserAgentPreset.IPHONE,
    label: 'iPhone',
    uaString: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
  {
    wire: UserAgentPreset.IPAD,
    label: 'iPad',
    uaString: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
];

export function getUserAgentMeta(wire: string): UserAgentMeta {
  return USER_AGENT_PRESETS.find((u) => u.wire === wire) ?? USER_AGENT_PRESETS[0];
}

export const DEFAULT_MAIN_MENU_ORDER: string[] = [
  'night_mode', 'bookmarks', 'history', 'downloads', 'incognito',
  'share', 'add_bookmark', 'desktop_site', 'tools', 'settings',
  'find', 'save_page', 'saved_pages', 'show_images', 'user_agent',
  'orientation', 'ad_blocking', 'block_elements', 'text_size', 'clear_data',
  'translate', 'video_player', 'customize_menu',
];

export const ALL_MAIN_MENU_ITEMS: string[] = [
  'night_mode', 'bookmarks', 'history', 'downloads', 'incognito',
  'share', 'add_bookmark', 'desktop_site', 'tools', 'settings',
  'find', 'save_page', 'saved_pages', 'show_images', 'user_agent',
  'orientation', 'ad_blocking', 'block_elements', 'text_size', 'clear_data',
  'translate', 'video_player', 'customize_menu', 'reload', 'scripts', 'reader_mode', 'close_tab',
  'site_config', 'view_source', 'print_pdf', 'add_favorite',
];

export const DEFAULT_TOOLS_ORDER: string[] = [
  'find', 'save_page', 'saved_pages', 'show_images', 'user_agent',
  'clear_data', 'text_size', 'ad_blocking', 'reload', 'close_tab',
];

export const DEFAULT_CONTEXT_MENU_ORDER: string[] = [
  'open_bg',
  'open_new_tab',
  'view_image',
  'save_image',
  'download_image',
  'copy_image',
  'share_image',
  'search_by_image',
  'picture_mode',
  'page_info',
  'block_elements',
  'copy_link_text',
  'select_text',
  'scan_qr',
  'copy_link',
  'share',
];

export const ALL_CONTEXT_MENU_ITEMS: string[] = [...DEFAULT_CONTEXT_MENU_ORDER];

export interface SpeedDialItem {
  id: string;
  title: string;
  url: string;
}

export function defaultSpeedDial(): SpeedDialItem[] {
  return [
    { id: 'ddg', title: 'DuckDuckGo', url: 'https://duckduckgo.com' },
    { id: 'wiki', title: 'Wikipedia', url: 'https://en.wikipedia.org' },
    { id: 'mdn', title: 'MDN Docs', url: 'https://developer.mozilla.org' },
    { id: 'gh', title: 'GitHub', url: 'https://github.com' },
  ];
}

export type BreezeShortcutId =
  | 'downloads'
  | 'history'
  | 'settings'
  | 'bookmarks'
  | 'video_player'
  | 'incognito';

export const ALL_BREEZE_SHORTCUTS: Array<{ id: BreezeShortcutId; label: string }> = [
  { id: 'downloads', label: 'Downloads' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
  { id: 'bookmarks', label: 'Bookmarks' },
  { id: 'video_player', label: 'Video player' },
  { id: 'incognito', label: 'Incognito' },
];

export type BreezeTileLayout = 'round' | 'material_dynamic' | 'squircle' | 'pill' | 'flat';

export interface HomepageCustomizationState {
  logoVisible: boolean;
  logoHeightPx: number;
  logoCornerRadiusPct: number;
  showWordmark: boolean;
  wordmarkStyle: 'gradient' | 'monochrome';
  searchCornerRadiusPct: number;
  searchOpacityPct: number;
  searchBorderWidthPx: number;
  searchBorderOpacityPct: number;
  searchBarStyle: string;
  showEngineButton: boolean;
  inlineSearchInput: boolean;
  backgroundPreset: string;
  showShortcuts: boolean;
  shortcutLayout: BreezeTileLayout;
  shortcutStyle: 'icon_label' | 'icon_only';
  shortcutSizePx: number;
  visibleShortcuts: BreezeShortcutId[];
  showFavorites: boolean;
  favoritesLayout: 'round' | 'material_dynamic' | 'squircle' | 'pill';
  showRecentActivity: boolean;
  showDateTime: boolean;
  showTopBarControls: boolean;
  favWidthPx: number;
  favCornerRadiusPct: number;
  favIconStyle: string;
  favIconColor: string;
  searchLocation: string;
  barEffect: string;
  showSearchPart: boolean;
}

export function defaultHomepageCustomization(): HomepageCustomizationState {
  return {
    logoVisible: true,
    logoHeightPx: 78,
    logoCornerRadiusPct: 50,
    showWordmark: true,
    wordmarkStyle: 'gradient',
    searchCornerRadiusPct: 100,
    searchOpacityPct: 6,
    searchBorderWidthPx: 1,
    searchBorderOpacityPct: 14,
    searchBarStyle: 'pill',
    showEngineButton: true,
    inlineSearchInput: true,
    backgroundPreset: 'amoled_auto',
    showShortcuts: true,
    shortcutLayout: 'round',
    shortcutStyle: 'icon_label',
    shortcutSizePx: 21,
    visibleShortcuts: ['downloads', 'history', 'settings', 'bookmarks', 'incognito'],
    showFavorites: true,
    favoritesLayout: 'squircle',
    showRecentActivity: true,
    showDateTime: true,
    showTopBarControls: true,
    favWidthPx: 48,
    favCornerRadiusPct: 100,
    favIconStyle: 'icon_first',
    favIconColor: 'colorful',
    searchLocation: 'address_bar',
    barEffect: 'transparent',
    showSearchPart: true,
  };
}

export interface VishSettingsState {
  toolbarUiMode: ToolbarUiMode;
  autoHideToolbars: boolean;
  enableTabBar: boolean;
  urlFieldContent: UrlFieldContent;
  toolbarColorMode: boolean;
  themeMode: ThemeMode;
  dynamicColorEnabled: boolean;
  colorPalette: MaterialColorPalette;
  nightMode: boolean;
  forceDarkWeb: boolean;
  searchEngine: SearchEngineOption;
  searchSuggestionsEnabled: boolean;
  searchToolbarEnabled: boolean;
  userAgentPreset: UserAgentPreset;
  desktopModeDefault: boolean;
  orientationMode: OrientationMode;
  adBlockEnabled: boolean;
  adBlockBuiltinEnabled: boolean;
  customFilters: string;
  doNotTrack: boolean;
  doNotSellGpc: boolean;
  disableWebrtc: boolean;
  forceZoom: boolean;
  webpageDebugging: boolean;
  javascriptEnabled: boolean;
  blockImages: boolean;
  showUndoCloseToast: boolean;
  clearOnExitCache: boolean;
  clearOnExitCookies: boolean;
  fontScalePercent: number;
  // Download settings
  defaultDownloadPath: string;
  maxConcurrentDownloads: number;
  splitParts: number;
  speedLimitKbps: number;
  retryCount: number;
  retryIntervalSec: number;
  duplicatePolicy: DuplicatePolicy;
  // General & extra
  startupBehavior: StartupBehavior;
  language: string;
  externalVideoPlayer: boolean;
  readerModeFontSize: number;
  dataSaverEnabled: boolean;
  // Search settings
  activeCustomEngineId: string;
  homepageMode: 'default' | 'search_engine' | 'custom';
  homepageCustomUrl: string;
  incognitoSearchEngine: string;
  incognitoSearchSuggestions: 'same_as_normal' | 'on' | 'off';
  showSearchHistoryInIncognito: boolean;
  rememberBrowsingMode: 'normal' | 'incognito';
  // Customization
  fontFamily: string;
  // Downloads
  useExternalDownloader: boolean;
  // AdBlock
  adBlockUpdateInterval: string;
  // Gestures & Advanced
  backForwardGestureEnabled: boolean;
  videoPlayerGesturesEnabled: boolean;
  keyboardShortcutsEnabled: boolean;
  volumeKeysScroll: boolean;
  disableCustomTabs: boolean;
  ignoreSslWarnings: boolean;
  showSnifferButtonAuto: boolean;
  // Site configuration global defaults
  micPermission: 'ask' | 'allow' | 'block';
  cameraPermission: 'ask' | 'allow' | 'block';
  clipboardAllowed: boolean;
  openAppPermission: 'ask' | 'allow' | 'block';
  pageRedirectionAllowed: boolean;
  locationPermission: 'ask' | 'allow' | 'block';
  cookiesAllowed: boolean;
  blockThirdPartyCookies: boolean;
  popupsAllowed: boolean;
  goBackWithoutReload: boolean;
  // Translation
  translationTargetLang: string;
  // Grabber settings
  grabberDisableImages: boolean;
  grabberDisableDocuments: boolean;
  grabberDisableAudio: boolean;
  grabberDefaultSort: 'quality' | 'size';
  grabberAutoScan: boolean;
  // Tab Manager settings
  tabViewMode: 'grid' | 'list';
  tabShowPinnedStrip: boolean;
  tabShowPreviews: boolean;
  tabSwipeEnabled: boolean;
  tabDragEnabled: boolean;
  tabAutoPruneEmptyGroups: boolean;
  tabConfirmCloseAll: boolean;
  tabRememberMode: boolean;
  // Downloads schedule
  scheduleDownloadEnabled: boolean;
  defaultScheduleTime: string; // HH:mm (24h)
  // Downloads engine & notifications (Breeze Downloads Manager)
  downloadSpeedLimitEnabled: boolean;
  downloadWifiOnly: boolean;
  downloadAutoResume: boolean;
  downloadCompleteSound: boolean;
  downloadProgressNotif: boolean;
  // Data Saver (matching screenshot)
  dataSaverOnlyMetered: boolean;
  dataSaverBlockVideo: boolean;
  dataSaverDisableAutoplay: boolean;
  dataSaverBlockMediaPreloading: boolean;
  dataSaverBlockWebFonts: boolean;
  dataSaverBlockThirdPartyFrames: boolean;
  dataSaverBlockScripts: boolean;
  dataSaverBlockCss: boolean;
  dataSaverReuseSavedContent: boolean;
  dataSaverRequestLighterPages: boolean;
  dataSaverDisableOnlineSuggestions: boolean;
  dataSaverDisableFavicons: boolean;
  // Privacy & Security (matching screenshot)
  useGenericUserAgent: boolean;
  httpsOnlyMode: boolean;
  strictCertificateChecking: boolean;
  websiteIsolation: boolean;
  secureDnsMode: 'off' | 'auto' | 'cloudflare' | 'quad9' | 'adguard';
  appLockEnabled: boolean;
  blockScreenshots: boolean;
  incognitoKeyboard: boolean;
  autoClearClipboardSec: number;
  autofillEnabled: boolean;
  autofillService: 'vish' | 'system' | 'none';
  // Password manager
  offerToSavePasswords: boolean;
  neverSavePasswordHosts: string[];
  // Custom menus
  mainMenuOrder: string[];
  contextMenuOrder: string[];
  toolsOrder: string[];
  homepage: HomepageCustomizationState;
  speedDial: SpeedDialItem[];
}

export function defaultSettingsState(): VishSettingsState {
  return {
    toolbarUiMode: ToolbarUiMode.SANDWICH,
    autoHideToolbars: false,
    enableTabBar: false,
    urlFieldContent: UrlFieldContent.TITLE,
    toolbarColorMode: true,
    themeMode: ThemeMode.DARK,
    dynamicColorEnabled: true,
    colorPalette: 'lavender',
    nightMode: true,
    forceDarkWeb: true,
    searchEngine: SearchEngineOption.GOOGLE,
    searchSuggestionsEnabled: true,
    searchToolbarEnabled: true,
    userAgentPreset: UserAgentPreset.DEFAULT,
    desktopModeDefault: false,
    orientationMode: OrientationMode.SYSTEM,
    adBlockEnabled: true,
    adBlockBuiltinEnabled: true,
    customFilters: '',
    doNotTrack: true,
    doNotSellGpc: false,
    disableWebrtc: false,
    forceZoom: false,
    webpageDebugging: false,
    javascriptEnabled: true,
    blockImages: false,
    showUndoCloseToast: true,
    clearOnExitCache: false,
    clearOnExitCookies: false,
    fontScalePercent: 100,
    defaultDownloadPath: '/storage/emulated/0/Download/Breeze',
    maxConcurrentDownloads: 2,
    splitParts: 8,
    speedLimitKbps: 10240,
    retryCount: 3,
    retryIntervalSec: 5,
    duplicatePolicy: DuplicatePolicy.ALWAYS_ASK,
    startupBehavior: StartupBehavior.DONT_RESTORE,
    language: 'System',
    externalVideoPlayer: false,
    readerModeFontSize: 17,
    dataSaverEnabled: false,
    activeCustomEngineId: '',
    homepageMode: 'default',
    homepageCustomUrl: '',
    incognitoSearchEngine: 'same_as_normal',
    incognitoSearchSuggestions: 'same_as_normal',
    showSearchHistoryInIncognito: false,
    rememberBrowsingMode: 'normal',
    fontFamily: 'System',
    useExternalDownloader: false,
    adBlockUpdateInterval: 'Never',
    backForwardGestureEnabled: true,
    videoPlayerGesturesEnabled: true,
    keyboardShortcutsEnabled: true,
    volumeKeysScroll: false,
    disableCustomTabs: false,
    ignoreSslWarnings: false,
    showSnifferButtonAuto: false,
    micPermission: 'ask',
    cameraPermission: 'ask',
    clipboardAllowed: true,
    openAppPermission: 'ask',
    pageRedirectionAllowed: true,
    locationPermission: 'block',
    cookiesAllowed: true,
    blockThirdPartyCookies: false,
    popupsAllowed: true,
    goBackWithoutReload: true,
    translationTargetLang: 'English',
    grabberDisableImages: false,
    grabberDisableDocuments: false,
    grabberDisableAudio: false,
    grabberDefaultSort: 'quality',
    grabberAutoScan: true,
    tabViewMode: 'grid',
    tabShowPinnedStrip: true,
    tabShowPreviews: true,
    tabSwipeEnabled: true,
    tabDragEnabled: true,
    tabAutoPruneEmptyGroups: true,
    tabConfirmCloseAll: true,
    tabRememberMode: false,
    scheduleDownloadEnabled: true,
    defaultScheduleTime: '02:00',
    downloadSpeedLimitEnabled: false,
    downloadWifiOnly: true,
    downloadAutoResume: true,
    downloadCompleteSound: true,
    downloadProgressNotif: true,
    dataSaverOnlyMetered: true,
    dataSaverBlockVideo: false,
    dataSaverDisableAutoplay: true,
    dataSaverBlockMediaPreloading: true,
    dataSaverBlockWebFonts: true,
    dataSaverBlockThirdPartyFrames: true,
    dataSaverBlockScripts: false,
    dataSaverBlockCss: false,
    dataSaverReuseSavedContent: true,
    dataSaverRequestLighterPages: true,
    dataSaverDisableOnlineSuggestions: true,
    dataSaverDisableFavicons: true,
    useGenericUserAgent: true,
    httpsOnlyMode: true,
    strictCertificateChecking: false,
    websiteIsolation: false,
    secureDnsMode: 'off',
    appLockEnabled: false,
    blockScreenshots: false,
    incognitoKeyboard: true,
    autoClearClipboardSec: 0,
    autofillEnabled: true,
    autofillService: 'vish',
    offerToSavePasswords: true,
    neverSavePasswordHosts: [],
    mainMenuOrder: [...DEFAULT_MAIN_MENU_ORDER],
    contextMenuOrder: [...DEFAULT_CONTEXT_MENU_ORDER],
    toolsOrder: [...DEFAULT_TOOLS_ORDER],
    homepage: defaultHomepageCustomization(),
    speedDial: defaultSpeedDial(),
  };
}
