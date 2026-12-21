import {
  ArchivedTabEntry,
  ArchivedTabGroup,
  BlockedElementRule,
  BookmarkEntry,
  CustomSearchEngine,
  DEFAULT_FILTER_SUBSCRIPTIONS,
  DEFAULT_KEYBOARD_SHORTCUTS,
  DEFAULT_TOOLBAR_GESTURES,
  DownloadEntry,
  FilterSubscription,
  HistoryEntry,
  KeyboardShortcutMapping,
  SavedCredential,
  SavedPageEntry,
  SavedTabState,
  SiteConfig,
  SiteExceptionEntry,
  TabGroup,
  ToolbarGestureMapping,
  UserScriptEntry,
} from '../state/extraDataModels';
import { ALL_CONTEXT_MENU_ITEMS, defaultSettingsState, VishSettingsState } from '../state/settingsModels';

const PREFIX = 'breeze_browser_v1_';
const LEGACY_PREFIX = 'vish_browser_v1_';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw =
      window.localStorage.getItem(PREFIX + key) ??
      window.localStorage.getItem(LEGACY_PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export const localStore = {
  loadSettings(): VishSettingsState {
    const defaults = defaultSettingsState();
    const saved = readJson<Partial<VishSettingsState>>('settings', {});
    return {
      ...defaults,
      ...saved,
      homepage: {
        ...defaults.homepage,
        ...(saved.homepage ?? {}),
        visibleShortcuts:
          Array.isArray(saved.homepage?.visibleShortcuts) && saved.homepage.visibleShortcuts.length > 0
            ? saved.homepage.visibleShortcuts
            : defaults.homepage.visibleShortcuts,
        shortcutLayout:
          saved.homepage?.shortcutLayout &&
          ['round', 'material_dynamic', 'squircle', 'pill', 'flat'].includes(saved.homepage.shortcutLayout)
            ? saved.homepage.shortcutLayout
            : defaults.homepage.shortcutLayout,
        favoritesLayout:
          saved.homepage?.favoritesLayout &&
          ['round', 'material_dynamic', 'squircle', 'pill'].includes(saved.homepage.favoritesLayout)
            ? saved.homepage.favoritesLayout
            : defaults.homepage.favoritesLayout,
        showDateTime:
          typeof saved.homepage?.showDateTime === 'boolean'
            ? saved.homepage.showDateTime
            : defaults.homepage.showDateTime,
      },
      speedDial:
        Array.isArray(saved.speedDial) && saved.speedDial.length > 0
          ? saved.speedDial
          : defaults.speedDial,
      mainMenuOrder: (() => {
        const base =
          Array.isArray(saved.mainMenuOrder) && saved.mainMenuOrder.length > 0
            ? saved.mainMenuOrder.map((id) => (id === 'mark_as_ad' ? 'block_elements' : id))
            : defaults.mainMenuOrder;
        try {
          const migKey = `${PREFIX}mig_video_player_menu_v1`;
          if (!window.localStorage.getItem(migKey)) {
            window.localStorage.setItem(migKey, '1');
            if (!base.includes('video_player')) {
              const custIdx = base.indexOf('customize_menu');
              if (custIdx >= 0) {
                const copy = [...base];
                copy.splice(custIdx, 0, 'video_player');
                return copy;
              }
              return [...base, 'video_player'];
            }
          }
        } catch {
          // ignore
        }
        return base;
      })(),
      contextMenuOrder:
        Array.isArray(saved.contextMenuOrder)
          ? saved.contextMenuOrder
              .map((id) => (id === 'mark_as_ad' ? 'block_elements' : id))
              .filter((id) => ALL_CONTEXT_MENU_ITEMS.includes(id))
          : defaults.contextMenuOrder,
      toolsOrder:
        Array.isArray(saved.toolsOrder) && saved.toolsOrder.length > 0
          ? saved.toolsOrder
          : defaults.toolsOrder,
      neverSavePasswordHosts: Array.isArray(saved.neverSavePasswordHosts)
        ? saved.neverSavePasswordHosts
        : [],
      splitParts:
        typeof saved.splitParts === 'number' && [1, 2, 4, 8, 16].includes(saved.splitParts)
          ? saved.splitParts
          : defaults.splitParts,
      speedLimitKbps:
        typeof saved.speedLimitKbps === 'number' && saved.speedLimitKbps > 0
          ? saved.speedLimitKbps
          : defaults.speedLimitKbps,
      dynamicColorEnabled:
        typeof saved.dynamicColorEnabled === 'boolean'
          ? saved.dynamicColorEnabled
          : defaults.dynamicColorEnabled,
      colorPalette:
        saved.colorPalette &&
        ['lavender', 'violet', 'ocean', 'mint', 'peach', 'rose'].includes(saved.colorPalette)
          ? saved.colorPalette
          : defaults.colorPalette,
      grabberDisableImages:
        typeof saved.grabberDisableImages === 'boolean'
          ? saved.grabberDisableImages
          : defaults.grabberDisableImages,
      grabberDisableDocuments:
        typeof saved.grabberDisableDocuments === 'boolean'
          ? saved.grabberDisableDocuments
          : defaults.grabberDisableDocuments,
      grabberDisableAudio:
        typeof saved.grabberDisableAudio === 'boolean'
          ? saved.grabberDisableAudio
          : defaults.grabberDisableAudio,
      grabberDefaultSort:
        saved.grabberDefaultSort === 'quality' || saved.grabberDefaultSort === 'size'
          ? saved.grabberDefaultSort
          : defaults.grabberDefaultSort,
      grabberAutoScan:
        typeof saved.grabberAutoScan === 'boolean'
          ? saved.grabberAutoScan
          : defaults.grabberAutoScan,
      tabViewMode:
        saved.tabViewMode === 'grid' || saved.tabViewMode === 'list'
          ? saved.tabViewMode
          : defaults.tabViewMode,
      tabShowPinnedStrip:
        typeof saved.tabShowPinnedStrip === 'boolean'
          ? saved.tabShowPinnedStrip
          : defaults.tabShowPinnedStrip,
      tabShowPreviews:
        typeof saved.tabShowPreviews === 'boolean'
          ? saved.tabShowPreviews
          : defaults.tabShowPreviews,
      tabSwipeEnabled:
        typeof saved.tabSwipeEnabled === 'boolean'
          ? saved.tabSwipeEnabled
          : defaults.tabSwipeEnabled,
      tabDragEnabled:
        typeof saved.tabDragEnabled === 'boolean'
          ? saved.tabDragEnabled
          : defaults.tabDragEnabled,
      tabAutoPruneEmptyGroups:
        typeof saved.tabAutoPruneEmptyGroups === 'boolean'
          ? saved.tabAutoPruneEmptyGroups
          : defaults.tabAutoPruneEmptyGroups,
      tabConfirmCloseAll:
        typeof saved.tabConfirmCloseAll === 'boolean'
          ? saved.tabConfirmCloseAll
          : defaults.tabConfirmCloseAll,
      tabRememberMode:
        typeof saved.tabRememberMode === 'boolean'
          ? saved.tabRememberMode
          : defaults.tabRememberMode,
    };
  },
  saveSettings(settings: VishSettingsState): void {
    writeJson('settings', settings);
  },

  loadBookmarks(): BookmarkEntry[] {
    return readJson<BookmarkEntry[]>('bookmarks', []);
  },
  saveBookmarks(items: BookmarkEntry[]): void {
    writeJson('bookmarks', items);
  },

  loadHistory(): HistoryEntry[] {
    return readJson<HistoryEntry[]>('history', []);
  },
  saveHistory(items: HistoryEntry[]): void {
    writeJson('history', items.slice(0, 500));
  },

  loadSavedPages(): SavedPageEntry[] {
    return readJson<SavedPageEntry[]>('saved_pages', []);
  },
  saveSavedPages(items: SavedPageEntry[]): void {
    writeJson('saved_pages', items);
  },

  loadDownloads(): DownloadEntry[] {
    return readJson<DownloadEntry[]>('downloads', []);
  },
  saveDownloads(items: DownloadEntry[]): void {
    writeJson('downloads', items);
  },

  loadScripts(): UserScriptEntry[] {
    return readJson<UserScriptEntry[]>('scripts', []);
  },
  saveScripts(items: UserScriptEntry[]): void {
    writeJson('scripts', items);
  },

  loadCustomEngines(): CustomSearchEngine[] {
    return readJson<CustomSearchEngine[]>('custom_engines', []);
  },
  saveCustomEngines(items: CustomSearchEngine[]): void {
    writeJson('custom_engines', items);
  },

  loadSiteConfigs(): SiteConfig[] {
    return readJson<SiteConfig[]>('site_configs', []);
  },
  saveSiteConfigs(items: SiteConfig[]): void {
    writeJson('site_configs', items);
  },

  loadSiteExceptions(): SiteExceptionEntry[] {
    return readJson<SiteExceptionEntry[]>('site_exceptions', []);
  },
  saveSiteExceptions(items: SiteExceptionEntry[]): void {
    writeJson('site_exceptions', items);
  },

  loadBlockedElements(): BlockedElementRule[] {
    return readJson<BlockedElementRule[]>('blocked_elements', []);
  },
  saveBlockedElements(items: BlockedElementRule[]): void {
    writeJson('blocked_elements', items);
  },

  loadSubscriptions(): FilterSubscription[] {
    const arr = readJson<FilterSubscription[]>('filter_subscriptions', []);
    return arr.length > 0 ? arr : DEFAULT_FILTER_SUBSCRIPTIONS;
  },
  saveSubscriptions(items: FilterSubscription[]): void {
    writeJson('filter_subscriptions', items);
  },

  loadToolbarGestures(): ToolbarGestureMapping[] {
    const arr = readJson<ToolbarGestureMapping[]>('toolbar_gestures', []);
    return arr.length > 0 ? arr : DEFAULT_TOOLBAR_GESTURES;
  },
  saveToolbarGestures(items: ToolbarGestureMapping[]): void {
    writeJson('toolbar_gestures', items);
  },

  loadKeyboardShortcuts(): KeyboardShortcutMapping[] {
    const arr = readJson<KeyboardShortcutMapping[]>('keyboard_shortcuts', []);
    return arr.length > 0 ? arr : DEFAULT_KEYBOARD_SHORTCUTS;
  },
  saveKeyboardShortcuts(items: KeyboardShortcutMapping[]): void {
    writeJson('keyboard_shortcuts', items);
  },

  loadOpenTabs(): SavedTabState[] {
    return readJson<SavedTabState[]>('open_tabs', []);
  },
  saveOpenTabs(items: SavedTabState[]): void {
    writeJson('open_tabs', items);
  },

  loadTabGroups(): TabGroup[] {
    const arr = readJson<TabGroup[]>('tab_groups', []);
    return Array.isArray(arr) ? arr : [];
  },
  saveTabGroups(items: TabGroup[]): void {
    writeJson('tab_groups', items);
  },

  loadArchivedTabs(): ArchivedTabEntry[] {
    const arr = readJson<ArchivedTabEntry[]>('archived_tabs', []);
    return Array.isArray(arr) ? arr : [];
  },
  saveArchivedTabs(items: ArchivedTabEntry[]): void {
    writeJson('archived_tabs', items.slice(0, 200));
  },

  loadArchivedTabGroups(): ArchivedTabGroup[] {
    const arr = readJson<ArchivedTabGroup[]>('archived_tab_groups', []);
    return Array.isArray(arr) ? arr : [];
  },
  saveArchivedTabGroups(items: ArchivedTabGroup[]): void {
    writeJson('archived_tab_groups', items.slice(0, 80));
  },

  loadCredentials(): SavedCredential[] {
    return readJson<SavedCredential[]>('vault_credentials', []);
  },
  saveCredentials(items: SavedCredential[]): void {
    writeJson('vault_credentials', items);
  },

  loadHomeBg(): string {
    return readJson<string>('home_bg', '');
  },
  saveHomeBg(dataUrl: string): void {
    writeJson('home_bg', dataUrl);
  },

  loadAdBlockStats(): { count: number; bytesSaved: number } {
    return readJson<{ count: number; bytesSaved: number }>('adblock_stats', {
      count: 0,
      bytesSaved: 0,
    });
  },
  saveAdBlockStats(count: number, bytesSaved: number): void {
    writeJson('adblock_stats', { count, bytesSaved });
  },

  loadCookiesForHost(host: string): Array<{ name: string; value: string }> {
    const all = readJson<Record<string, Array<{ name: string; value: string }>>>('site_cookies', {});
    return all[host.toLowerCase()] ?? [];
  },
  clearCookiesForHost(host: string): void {
    const all = readJson<Record<string, Array<{ name: string; value: string }>>>('site_cookies', {});
    delete all[host.toLowerCase()];
    writeJson('site_cookies', all);
  },
  clearAllCookies(): void {
    writeJson('site_cookies', {});
  },
};
