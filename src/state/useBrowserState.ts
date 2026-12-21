import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { normalizeFilterDomain, sharedAdBlockEngine } from '../core/vishFilter';
import { extractHost, resolveInput } from '../core/vishUrl';
import { localStore } from '../data/localStore';
import {
  ArchivedTabEntry,
  ArchivedTabGroup,
  BlockedElementRule,
  BookmarkEntry,
  BrowserRoute,
  BrowserTab,
  CustomSearchEngine,
  DEFAULT_KEYBOARD_SHORTCUTS,
  DEFAULT_TOOLBAR_GESTURES,
  DownloadEntry,
  FilterSubscription,
  HistoryEntry,
  KeyboardShortcutMapping,
  NewDownloadOptions,
  PendingDownloadRequest,
  SavedCredential,
  SavedPageEntry,
  SiteConfig,
  SiteExceptionEntry,
  SiteSettingKey,
  TabGroup,
  ToolbarGestureMapping,
  UserScriptEntry,
} from './extraDataModels';
import {
  DEFAULT_MAIN_MENU_ORDER,
  DEFAULT_TOOLS_ORDER,
  DEFAULT_CONTEXT_MENU_ORDER,
  DuplicatePolicy,
  formatSearchQuery,
  getSearchEngineMeta,
  SearchEngineOption,
  StartupBehavior,
  ThemeMode,
  VishSettingsState,
} from './settingsModels';

export function useBrowserState() {
  const nextTabIdRef = useRef(1);
  const closedTabsRef = useRef<BrowserTab[]>([]);
  const allocTabId = () => nextTabIdRef.current++;

  const [settings, setSettingsState] = useState<VishSettingsState>(() => localStore.loadSettings());
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  const [tabs, setTabs] = useState<BrowserTab[]>(() => {
    const s = localStore.loadSettings();
    const startIncognito = s.rememberBrowsingMode === 'incognito';
    if (!startIncognito && s.startupBehavior === StartupBehavior.RESTORE_TABS) {
      const saved = localStore.loadOpenTabs();
      if (saved.length > 0) {
        return saved.map((st) => ({
          id: allocTabId(),
          title: st.title,
          url: st.url,
          isHome: st.isHome,
          isIncognito: false,
          isDesktopMode: st.isDesktopMode,
          isLoading: false,
          progress: 0,
          canGoBack: false,
          canGoForward: false,
          navHistory: st.isHome ? [] : [st.url],
          navIndex: st.isHome ? -1 : 0,
          pinned: Boolean(st.pinned),
          groupId: st.pinned ? null : st.groupId ?? null,
        }));
      }
    }
    const customStart =
      !startIncognito && s.homepageMode === 'custom' && /^https?:\/\//i.test(s.homepageCustomUrl)
        ? s.homepageCustomUrl
        : '';
    return [
      {
        id: allocTabId(),
        title: startIncognito ? 'Incognito' : customStart ? customStart : 'Homepage',
        url: customStart,
        isHome: !customStart,
        isIncognito: startIncognito,
        isDesktopMode: s.desktopModeDefault,
        isLoading: false,
        progress: 0,
        canGoBack: false,
        canGoForward: false,
        navHistory: customStart ? [customStart] : [],
        navIndex: customStart ? 0 : -1,
      },
    ];
  });

  const [activeTabId, setActiveTabId] = useState<number>(() => tabs[tabs.length - 1]?.id ?? 1);
  const [route, setRoute] = useState<BrowserRoute>(BrowserRoute.BROWSER);
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>(() => localStore.loadBookmarks());
  const [history, setHistory] = useState<HistoryEntry[]>(() => localStore.loadHistory());
  const [savedPages, setSavedPages] = useState<SavedPageEntry[]>(() => localStore.loadSavedPages());
  const [downloads, setDownloads] = useState<DownloadEntry[]>(() => localStore.loadDownloads());
  const [pendingDownload, setPendingDownload] = useState<PendingDownloadRequest | null>(null);
  const [scripts, setScripts] = useState<UserScriptEntry[]>(() => localStore.loadScripts());
  const [customEngines, setCustomEngines] = useState<CustomSearchEngine[]>(() => localStore.loadCustomEngines());
  const [siteConfigs, setSiteConfigs] = useState<SiteConfig[]>(() => localStore.loadSiteConfigs());
  const [siteExceptions, setSiteExceptions] = useState<SiteExceptionEntry[]>(() => localStore.loadSiteExceptions());
  const [blockedElements, setBlockedElements] = useState<BlockedElementRule[]>(() => localStore.loadBlockedElements());
  const [subscriptions, setSubscriptions] = useState<FilterSubscription[]>(() => localStore.loadSubscriptions());
  const [toolbarGestures, setToolbarGestures] = useState<ToolbarGestureMapping[]>(() => localStore.loadToolbarGestures());
  const [keyboardShortcuts, setKeyboardShortcuts] = useState<KeyboardShortcutMapping[]>(() => localStore.loadKeyboardShortcuts());
  const [homeBgImage, setHomeBgImage] = useState<string>(() => localStore.loadHomeBg());
  const [savedCredentials, setSavedCredentials] = useState<SavedCredential[]>(() => localStore.loadCredentials());
  const [tabGroups, setTabGroups] = useState<TabGroup[]>(() =>
    localStore.loadTabGroups().filter((g) => !g.incognito)
  );
  const [archivedTabs, setArchivedTabs] = useState<ArchivedTabEntry[]>(() =>
    localStore.loadArchivedTabs().filter((t) => !t.isIncognito)
  );
  const [archivedTabGroups, setArchivedTabGroups] = useState<ArchivedTabGroup[]>(() =>
    localStore.loadArchivedTabGroups().filter((g) => !g.incognito)
  );

  const initialAdStats = useMemo(() => localStore.loadAdBlockStats(), []);
  const [adBlockTotalCount, setAdBlockTotalCount] = useState<number>(initialAdStats.count);
  const [adBlockBytesSaved, setAdBlockBytesSaved] = useState<number>(initialAdStats.bytesSaved);

  const [isOmniboxOpen, setIsOmniboxOpen] = useState(false);
  const [omniboxQuery, setOmniboxQuery] = useState('');
  const [isOverflowMenuOpen, setIsOverflowMenuOpen] = useState(false);
  const [isTabSwitcherOpen, setIsTabSwitcherOpen] = useState(false);
  const [isToolsSheetOpen, setIsToolsSheetOpen] = useState(false);
  const [isGrabberOpen, setIsGrabberOpen] = useState(false);
  const [isAddBookmarkOpen, setIsAddBookmarkOpen] = useState(false);
  const [isFindInPageOpen, setIsFindInPageOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findActiveOrdinal, setFindActiveOrdinal] = useState(0);
  const [findTotalMatches, setFindTotalMatches] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [undoCloseTabTitle, setUndoCloseTabTitle] = useState<string | null>(null);
  const [toolbarsHiddenByScroll, setToolbarsHiddenByScroll] = useState(false);

  const statusTimerRef = useRef<number | null>(null);
  const showStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatusMessage(null), 2800);
  }, []);

  const activeTab = useMemo<BrowserTab>(
    () =>
      tabs.find((t) => t.id === activeTabId) ??
      tabs[0] ?? {
        id: -1,
        title: 'Homepage',
        url: '',
        isHome: true,
        isIncognito: false,
        isDesktopMode: settings.desktopModeDefault,
        isLoading: false,
        progress: 0,
        canGoBack: false,
        canGoForward: false,
        navHistory: [],
        navIndex: -1,
      },
    [tabs, activeTabId, settings.desktopModeDefault]
  );

  const tabsRef = useRef(tabs);
  const tabGroupsRef = useRef(tabGroups);
  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);
  useEffect(() => {
    tabGroupsRef.current = tabGroups;
  }, [tabGroups]);

  // Sync adblock engine settings
  useEffect(() => {
    sharedAdBlockEngine.setBuiltinEnabled(settings.adBlockBuiltinEnabled);
    sharedAdBlockEngine.setCustomDomains(settings.customFilters);
  }, [settings.adBlockBuiltinEnabled, settings.customFilters]);

  // Persist open tabs when RESTORE_TABS is enabled
  useEffect(() => {
    if (settings.startupBehavior !== StartupBehavior.RESTORE_TABS) return;
    const normal = tabs
      .filter((t) => !t.isIncognito)
      .map((t) => ({
        title: t.title,
        url: t.url,
        isHome: t.isHome,
        isDesktopMode: t.isDesktopMode,
        pinned: Boolean(t.pinned),
        groupId: t.pinned ? null : t.groupId ?? null,
      }));
    localStore.saveOpenTabs(normal);
  }, [tabs, settings.startupBehavior]);

  // Persist non-incognito tab groups & archive
  useEffect(() => {
    localStore.saveTabGroups(tabGroups.filter((g) => !g.incognito));
  }, [tabGroups]);
  useEffect(() => {
    localStore.saveArchivedTabs(archivedTabs.filter((t) => !t.isIncognito));
  }, [archivedTabs]);
  useEffect(() => {
    localStore.saveArchivedTabGroups(archivedTabGroups.filter((g) => !g.incognito));
  }, [archivedTabGroups]);

  const updateSettings = useCallback((transform: (prev: VishSettingsState) => VishSettingsState) => {
    setSettingsState((prev) => {
      const next = transform(prev);
      localStore.saveSettings(next);
      return next;
    });
  }, []);

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      updateSettings((s) => ({ ...s, themeMode: mode, nightMode: mode === ThemeMode.DARK }));
    },
    [updateSettings]
  );

  const setSearchEngine = useCallback(
    (engine: SearchEngineOption) => {
      updateSettings((s) => ({ ...s, searchEngine: engine, activeCustomEngineId: '' }));
      showStatus(`Search engine: ${getSearchEngineMeta(engine).label}`);
    },
    [updateSettings, showStatus]
  );

  const resolveSearchUrl = useCallback(
    (query: string, forIncognito: boolean): string => {
      const enc = encodeURIComponent(query);
      if (forIncognito && settings.incognitoSearchEngine !== 'same_as_normal') {
        return formatSearchQuery(getSearchEngineMeta(settings.incognitoSearchEngine), query);
      }
      if (settings.activeCustomEngineId) {
        const custom = customEngines.find((c) => c.id === settings.activeCustomEngineId);
        if (custom && custom.urlTemplate.includes('%s')) {
          return custom.urlTemplate.replace('%s', enc);
        }
      }
      return formatSearchQuery(getSearchEngineMeta(settings.searchEngine), query);
    },
    [settings, customEngines]
  );

  const extractSearchQueryFromUrl = useCallback(
    (url: string): string | null => {
      if (!url || !/^https?:\/\//i.test(url)) return null;
      try {
        const u = new URL(url);
        const host = u.hostname.toLowerCase();
        const path = u.pathname.toLowerCase();
        let q: string | null = null;
        if (host.includes('search.brave.com') && path.startsWith('/search')) q = u.searchParams.get('q');
        else if ((host === 'duckduckgo.com' || host.endsWith('.duckduckgo.com')) && u.searchParams.get('q')) q = u.searchParams.get('q');
        else if ((host === 'google.com' || host.includes('.google.')) && path.startsWith('/search')) q = u.searchParams.get('q');
        else if (host.includes('startpage.com') && path.includes('/search')) q = u.searchParams.get('query') ?? u.searchParams.get('q');
        else if (host.includes('bing.com') && path.startsWith('/search')) q = u.searchParams.get('q');
        else if (host.includes('search.yahoo.com') && path.startsWith('/search')) q = u.searchParams.get('p');
        if (q && q.trim()) return q;
        for (const ce of customEngines) {
          const ceUrl = ce.urlTemplate.replace('%s', 'x');
          const ceHost = new URL(ceUrl).hostname.toLowerCase();
          if (ceHost && host === ceHost) {
            const m = /[?&]([a-zA-Z0-9_]+)=%s/.exec(ce.urlTemplate);
            if (m) {
              const val = u.searchParams.get(m[1]);
              if (val && val.trim()) return val;
            }
          }
        }
        return null;
      } catch {
        return null;
      }
    },
    [customEngines]
  );

  const recordHistory = useCallback((title: string, url: string) => {
    if (!/^https?:\/\//i.test(url)) return;
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.url !== url);
      const next: HistoryEntry[] = [
        { id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, title: title || url, url, timestampMs: Date.now() },
        ...filtered,
      ].slice(0, 500);
      localStore.saveHistory(next);
      return next;
    });
  }, []);

  const loadUrlInActiveTab = useCallback(
    (url: string, titleOverride?: string, savedPageId?: string) => {
      let targetUrl = url;
      if (settings.httpsOnlyMode && /^http:\/\//i.test(targetUrl)) {
        targetUrl = targetUrl.replace(/^http:\/\//i, 'https://');
        showStatus('Upgraded to HTTPS (HTTPS-Only Mode)');
      }
      const host = extractHost(targetUrl) ?? targetUrl;
      const shouldBlock = settings.adBlockEnabled && sharedAdBlockEngine.shouldBlock(targetUrl);
      if (shouldBlock) {
        setAdBlockTotalCount((c) => {
          const nc = c + 1;
          setAdBlockBytesSaved((b) => {
            const nb = b + 48 * 1024;
            localStore.saveAdBlockStats(nc, nb);
            return nb;
          });
          return nc;
        });
        showStatus(`Blocked tracker/ad domain: ${host}`);
        return;
      }
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTabId) return t;
          const nextHist = [...t.navHistory.slice(0, t.navIndex + 1), targetUrl];
          const nextIdx = nextHist.length - 1;
          const resolvedTitle = titleOverride || host || targetUrl;
          if (!t.isIncognito) recordHistory(resolvedTitle, targetUrl);
          return {
            ...t,
            isHome: false,
            url: targetUrl,
            title: resolvedTitle,
            isLoading: false,
            progress: 100,
            navHistory: nextHist,
            navIndex: nextIdx,
            canGoBack: nextIdx > 0,
            canGoForward: false,
            savedPageId,
            readerMode: false,
          };
        })
      );
      setIsOmniboxOpen(false);
      setRoute(BrowserRoute.BROWSER);
      setToolbarsHiddenByScroll(false);
    },
    [activeTabId, settings.adBlockEnabled, settings.httpsOnlyMode, recordHistory, showStatus]
  );

  const switchSearchEngineAndRequery = useCallback(
    (engine: SearchEngineOption) => {
      setSearchEngine(engine);
      if (!activeTab.isHome) {
        const q = extractSearchQueryFromUrl(activeTab.url);
        if (q) {
          loadUrlInActiveTab(formatSearchQuery(getSearchEngineMeta(engine), q));
        }
      }
    },
    [activeTab, extractSearchQueryFromUrl, loadUrlInActiveTab, setSearchEngine]
  );

  const openHomeInActiveTab = useCallback(() => {
    if (settings.homepageMode === 'custom' && /^https?:\/\//i.test(settings.homepageCustomUrl)) {
      loadUrlInActiveTab(settings.homepageCustomUrl);
      return;
    }
    if (settings.homepageMode === 'search_engine') {
      const base = resolveSearchUrl('', activeTab.isIncognito).split('?')[0];
      if (base) {
        loadUrlInActiveTab(base);
        return;
      }
    }
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTabId
          ? {
              ...t,
              isHome: true,
              title: t.isIncognito ? 'Incognito' : 'Homepage',
              url: '',
              isLoading: false,
              progress: 0,
              savedPageId: undefined,
              readerMode: false,
            }
          : t
      )
    );
    setIsOmniboxOpen(false);
    setIsFindInPageOpen(false);
    setRoute(BrowserRoute.BROWSER);
    setToolbarsHiddenByScroll(false);
  }, [activeTabId, activeTab.isIncognito, loadUrlInActiveTab, resolveSearchUrl, settings]);

  const goBackInActiveTab = useCallback(() => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTabId || t.navIndex <= 0) return t;
        const nextIdx = t.navIndex - 1;
        const nextUrl = t.navHistory[nextIdx];
        return {
          ...t,
          isHome: false,
          url: nextUrl,
          title: extractHost(nextUrl) ?? nextUrl,
          navIndex: nextIdx,
          canGoBack: nextIdx > 0,
          canGoForward: nextIdx < t.navHistory.length - 1,
        };
      })
    );
  }, [activeTabId]);

  const goForwardInActiveTab = useCallback(() => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTabId || t.navIndex >= t.navHistory.length - 1) return t;
        const nextIdx = t.navIndex + 1;
        const nextUrl = t.navHistory[nextIdx];
        return {
          ...t,
          isHome: false,
          url: nextUrl,
          title: extractHost(nextUrl) ?? nextUrl,
          navIndex: nextIdx,
          canGoBack: nextIdx > 0,
          canGoForward: nextIdx < t.navHistory.length - 1,
        };
      })
    );
  }, [activeTabId]);

  const reloadActiveTab = useCallback(() => {
    if (activeTab.isHome) return;
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTabId ? { ...t, isLoading: true, progress: 40 } : t))
    );
    window.setTimeout(() => {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTabId ? { ...t, isLoading: false, progress: 100 } : t))
      );
    }, 350);
  }, [activeTab.isHome, activeTabId]);

  const submitInput = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        openHomeInActiveTab();
        return;
      }
      const action = resolveInput(trimmed, (q) => resolveSearchUrl(q, activeTab.isIncognito));
      if (action.type === 'load_url') {
        loadUrlInActiveTab(action.url);
      } else if (action.type === 'search') {
        loadUrlInActiveTab(action.url, `Search: ${action.query}`);
      } else if (action.type === 'open_home') {
        openHomeInActiveTab();
      } else {
        setIsOmniboxOpen(false);
        showStatus(action.reason);
      }
    },
    [activeTab.isIncognito, loadUrlInActiveTab, openHomeInActiveTab, resolveSearchUrl, showStatus]
  );

  const openOmnibox = useCallback(() => {
    setOmniboxQuery(activeTab.isHome ? '' : activeTab.url);
    setIsOmniboxOpen(true);
    setIsOverflowMenuOpen(false);
    setIsTabSwitcherOpen(false);
    setIsToolsSheetOpen(false);
  }, [activeTab]);

  const suggestions = useMemo(() => {
    const isInc = activeTab.isIncognito;
    const allowed = isInc
      ? settings.incognitoSearchSuggestions === 'off'
        ? false
        : settings.incognitoSearchSuggestions === 'on'
          ? true
          : settings.searchSuggestionsEnabled
      : settings.searchSuggestionsEnabled;
    if (!allowed) return [];
    const q = omniboxQuery.trim().toLowerCase();
    if (!q) return [];
    const out = new Set<string>();
    bookmarks.forEach((b) => {
      if (b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)) out.add(b.url);
    });
    settings.speedDial.forEach((s) => {
      if (s.title.toLowerCase().includes(q) || s.url.toLowerCase().includes(q)) out.add(s.url);
    });
    if (!isInc || settings.showSearchHistoryInIncognito) {
      history.forEach((h) => {
        if (h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) out.add(h.url);
      });
    }
    if (!settings.dataSaverDisableOnlineSuggestions) {
      out.add(omniboxQuery.trim());
    }
    return Array.from(out).slice(0, 6);
  }, [activeTab.isIncognito, bookmarks, history, omniboxQuery, settings]);

  const createNewTab = useCallback(
    (incognito = false) => {
      const id = allocTabId();
      const newTab: BrowserTab = {
        id,
        title: incognito ? 'Incognito' : 'Homepage',
        url: '',
        isHome: true,
        isIncognito: incognito,
        isDesktopMode: settings.desktopModeDefault,
        isLoading: false,
        progress: 0,
        canGoBack: false,
        canGoForward: false,
        navHistory: [],
        navIndex: -1,
      };
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(id);
      setIsTabSwitcherOpen(false);
      setIsOverflowMenuOpen(false);
      setIsFindInPageOpen(false);
      setRoute(BrowserRoute.BROWSER);
    },
    [settings.desktopModeDefault]
  );

  const openUrlInNewTab = useCallback(
    (url: string, background = false) => {
      const id = allocTabId();
      const host = extractHost(url) ?? url;
      const newTab: BrowserTab = {
        id,
        title: host,
        url,
        isHome: false,
        isIncognito: activeTab.isIncognito,
        isDesktopMode: settings.desktopModeDefault,
        isLoading: false,
        progress: 100,
        canGoBack: false,
        canGoForward: false,
        navHistory: [url],
        navIndex: 0,
      };
      setTabs((prev) => [...prev, newTab]);
      if (!background) {
        setActiveTabId(id);
        setRoute(BrowserRoute.BROWSER);
      } else {
        showStatus('Opened in background tab');
      }
      if (!activeTab.isIncognito) recordHistory(host, url);
    },
    [activeTab.isIncognito, recordHistory, settings.desktopModeDefault, showStatus]
  );

  const closeTab = useCallback(
    (tabId: number) => {
      setTabs((prev) => {
        const target = prev.find((t) => t.id === tabId);
        if (!target) return prev;
        closedTabsRef.current.push(target);
        const remaining = prev.filter((t) => t.id !== tabId);
        const nextTabs =
          remaining.length > 0
            ? remaining
            : [
                {
                  id: allocTabId(),
                  title: 'Homepage',
                  url: '',
                  isHome: true,
                  isIncognito: false,
                  isDesktopMode: settings.desktopModeDefault,
                  isLoading: false,
                  progress: 0,
                  canGoBack: false,
                  canGoForward: false,
                  navHistory: [],
                  navIndex: -1,
                },
              ];
        if (activeTabId === tabId) {
          setActiveTabId(nextTabs[nextTabs.length - 1].id);
        }
        if (settings.showUndoCloseToast && !target.isIncognito) {
          setUndoCloseTabTitle(target.title);
          window.setTimeout(() => setUndoCloseTabTitle(null), 3500);
        }
        return nextTabs;
      });
    },
    [activeTabId, settings.desktopModeDefault, settings.showUndoCloseToast]
  );

  const undoCloseTab = useCallback(() => {
    const restored = closedTabsRef.current.pop();
    if (!restored) return;
    const id = allocTabId();
    const t = { ...restored, id };
    setTabs((prev) => [...prev, t]);
    setActiveTabId(id);
    setUndoCloseTabTitle(null);
  }, []);

  const selectNextTab = useCallback(() => {
    if (tabs.length <= 1) return;
    const rawIdx = tabs.findIndex((t) => t.id === activeTabId);
    const idx = rawIdx < 0 ? 0 : rawIdx;
    const next = tabs[(idx + 1) % tabs.length];
    setActiveTabId(next.id);
  }, [tabs, activeTabId]);

  const selectPrevTab = useCallback(() => {
    if (tabs.length <= 1) return;
    const rawIdx = tabs.findIndex((t) => t.id === activeTabId);
    const idx = rawIdx < 0 ? 0 : rawIdx;
    const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
    setActiveTabId(prev.id);
  }, [tabs, activeTabId]);

  const toggleDesktopForActiveTab = useCallback(() => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTabId ? { ...t, isDesktopMode: !t.isDesktopMode } : t))
    );
    setIsOverflowMenuOpen(false);
    showStatus(!activeTab.isDesktopMode ? 'Desktop site enabled' : 'Mobile site enabled');
  }, [activeTab.isDesktopMode, activeTabId, showStatus]);

  const toggleReaderMode = useCallback(() => {
    if (activeTab.isHome) return;
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTabId ? { ...t, readerMode: !t.readerMode } : t))
    );
    setIsOverflowMenuOpen(false);
  }, [activeTab.isHome, activeTabId]);

  // --- Advanced Tab Manager Helpers ---
  const makeUid = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const pruneGroupsIfNeeded = useCallback(
    (nextTabs: BrowserTab[], currentGroups: TabGroup[]): { groups: TabGroup[]; pruned: TabGroup[] } => {
      if (!settingsRef.current.tabAutoPruneEmptyGroups) {
        return { groups: currentGroups, pruned: [] };
      }
      const pruned: TabGroup[] = [];
      const kept = currentGroups.filter((g) => {
        const hasAny = nextTabs.some(
          (t) => !t.pinned && t.isIncognito === g.incognito && t.groupId === g.id
        );
        if (!hasAny) pruned.push(g);
        return hasAny;
      });
      return { groups: kept, pruned };
    },
    []
  );

  const togglePinTab = useCallback(
    (id: number) => {
      const next = tabsRef.current.map((t) => {
        if (t.id !== id) return t;
        const nextPin = !t.pinned;
        return { ...t, pinned: nextPin, groupId: nextPin ? null : t.groupId ?? null };
      });
      const { groups: nextGroups } = pruneGroupsIfNeeded(next, tabGroupsRef.current);
      tabsRef.current = next;
      tabGroupsRef.current = nextGroups;
      setTabs(next);
      setTabGroups(nextGroups);
    },
    [pruneGroupsIfNeeded]
  );

  const setTabsPinned = useCallback(
    (ids: number[], pinned: boolean) => {
      const idSet = new Set(ids);
      const next = tabsRef.current.map((t) =>
        idSet.has(t.id) ? { ...t, pinned, groupId: pinned ? null : t.groupId ?? null } : t
      );
      const { groups: nextGroups } = pruneGroupsIfNeeded(next, tabGroupsRef.current);
      tabsRef.current = next;
      tabGroupsRef.current = nextGroups;
      setTabs(next);
      setTabGroups(nextGroups);
    },
    [pruneGroupsIfNeeded]
  );

  const createTabGroup = useCallback(
    (name: string, color: string, incognito: boolean, tabIds: number[]) => {
      const newGroup: TabGroup = {
        id: makeUid('tg'),
        name: name.trim() || 'Untitled Group',
        color,
        incognito,
        collapsed: false,
      };
      const idSet = new Set(tabIds);
      const next = tabsRef.current.map((t) =>
        idSet.has(t.id) && t.isIncognito === incognito
          ? { ...t, pinned: false, groupId: newGroup.id }
          : t
      );
      const { groups: prunedExisting } = pruneGroupsIfNeeded(next, tabGroupsRef.current);
      const nextGroups = [...prunedExisting, newGroup];
      tabsRef.current = next;
      tabGroupsRef.current = nextGroups;
      setTabs(next);
      setTabGroups(nextGroups);
    },
    [pruneGroupsIfNeeded]
  );

  const updateTabGroup = useCallback((groupId: string, name: string, color: string) => {
    setTabGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, name: name.trim() || g.name, color } : g))
    );
  }, []);

  const toggleTabGroupCollapsed = useCallback((groupId: string) => {
    setTabGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, collapsed: !g.collapsed } : g))
    );
  }, []);

  const moveTabsToGroup = useCallback(
    (tabIds: number[], groupId: string | null) => {
      const idSet = new Set(tabIds);
      const next = tabsRef.current.map((t) =>
        idSet.has(t.id) ? { ...t, pinned: groupId ? false : t.pinned, groupId } : t
      );
      const { groups: nextGroups } = pruneGroupsIfNeeded(next, tabGroupsRef.current);
      tabsRef.current = next;
      tabGroupsRef.current = nextGroups;
      setTabs(next);
      setTabGroups(nextGroups);
    },
    [pruneGroupsIfNeeded]
  );

  const ungroupAllInGroup = useCallback((groupId: string) => {
    setTabs((prev) => prev.map((t) => (t.groupId === groupId ? { ...t, groupId: null } : t)));
    setTabGroups((prev) => prev.filter((g) => g.id !== groupId));
  }, []);

  const reorderTabs = useCallback(
    (fromId: number, toId: number) => {
      if (fromId === toId) return;
      const prev = tabsRef.current;
      const fromIdx = prev.findIndex((t) => t.id === fromId);
      const toIdx = prev.findIndex((t) => t.id === toId);
      if (fromIdx < 0 || toIdx < 0) return;
      const copy = [...prev];
      const target = copy[toIdx];
      const [moved] = copy.splice(fromIdx, 1);
      const updated: BrowserTab = {
        ...moved,
        pinned: Boolean(target.pinned),
        groupId: target.pinned ? null : target.groupId ?? null,
      };
      const insertIdx = copy.findIndex((t) => t.id === toId);
      copy.splice(insertIdx < 0 ? copy.length : insertIdx, 0, updated);
      const { groups: nextGroups } = pruneGroupsIfNeeded(copy, tabGroupsRef.current);
      tabsRef.current = copy;
      tabGroupsRef.current = nextGroups;
      setTabs(copy);
      setTabGroups(nextGroups);
    },
    [pruneGroupsIfNeeded]
  );

  const moveTabIntoGroup = useCallback(
    (tabId: number, groupId: string) => {
      const next = tabsRef.current.map((t) =>
        t.id === tabId ? { ...t, pinned: false, groupId } : t
      );
      const { groups: nextGroups } = pruneGroupsIfNeeded(next, tabGroupsRef.current);
      tabsRef.current = next;
      tabGroupsRef.current = nextGroups;
      setTabs(next);
      setTabGroups(nextGroups);
    },
    [pruneGroupsIfNeeded]
  );

  const reorderTabGroups = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    setTabGroups((prev) => {
      const fromIdx = prev.findIndex((g) => g.id === fromId);
      const toIdx = prev.findIndex((g) => g.id === toId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      const insertIdx = copy.findIndex((g) => g.id === toId);
      copy.splice(insertIdx < 0 ? copy.length : insertIdx, 0, moved);
      return copy;
    });
  }, []);

  const ensureActiveValid = useCallback((nextTabs: BrowserTab[], prevActiveId: number) => {
    if (nextTabs.some((t) => t.id === prevActiveId)) return prevActiveId;
    return nextTabs[nextTabs.length - 1]?.id ?? prevActiveId;
  }, []);

  const deleteTabWithUndo = useCallback(
    (tabId: number): (() => void) | null => {
      const idx = tabs.findIndex((t) => t.id === tabId);
      if (idx < 0) return null;
      const removed = tabs[idx];
      const remaining = tabs.filter((t) => t.id !== tabId);
      const { groups: nextGroups, pruned } = pruneGroupsIfNeeded(remaining, tabGroups);
      setTabs(remaining);
      setTabGroups(nextGroups);
      setActiveTabId((cur) => ensureActiveValid(remaining, cur));

      return () => {
        setTabGroups((gPrev) => {
          const restored = [...gPrev];
          pruned.forEach((p) => {
            if (!restored.some((x) => x.id === p.id)) restored.push(p);
          });
          return restored;
        });
        setTabs((tPrev) => {
          if (tPrev.some((x) => x.id === removed.id)) return tPrev;
          const copy = [...tPrev];
          copy.splice(Math.min(idx, copy.length), 0, removed);
          return copy;
        });
        setActiveTabId(removed.id);
      };
    },
    [ensureActiveValid, pruneGroupsIfNeeded, tabGroups, tabs]
  );

  const deleteTabsBulkWithUndo = useCallback(
    (ids: number[]): (() => void) | null => {
      if (ids.length === 0) return null;
      const idSet = new Set(ids);
      const removed = tabs.filter((t) => idSet.has(t.id));
      if (removed.length === 0) return null;
      const remaining = tabs.filter((t) => !idSet.has(t.id));
      const { groups: nextGroups, pruned } = pruneGroupsIfNeeded(remaining, tabGroups);
      setTabs(remaining);
      setTabGroups(nextGroups);
      setActiveTabId((cur) => ensureActiveValid(remaining, cur));

      return () => {
        setTabGroups((gPrev) => {
          const restored = [...gPrev];
          pruned.forEach((p) => {
            if (!restored.some((x) => x.id === p.id)) restored.push(p);
          });
          return restored;
        });
        setTabs((tPrev) => {
          const existing = new Set(tPrev.map((x) => x.id));
          return [...tPrev, ...removed.filter((r) => !existing.has(r.id))];
        });
      };
    },
    [ensureActiveValid, pruneGroupsIfNeeded, tabGroups, tabs]
  );

  const archiveTabsWithUndo = useCallback(
    (ids: number[]): (() => void) | null => {
      if (ids.length === 0) return null;
      const idSet = new Set(ids);
      const originals = tabs.filter((t) => idSet.has(t.id));
      if (originals.length === 0) return null;
      const now = Date.now();
      const archivedCopies: ArchivedTabEntry[] = originals.map((t) => ({
        id: makeUid('at'),
        title: t.title,
        url: t.url,
        isHome: t.isHome,
        isIncognito: t.isIncognito,
        isDesktopMode: t.isDesktopMode,
        archivedAtMs: now,
      }));
      const remaining = tabs.filter((t) => !idSet.has(t.id));
      const { groups: nextGroups, pruned } = pruneGroupsIfNeeded(remaining, tabGroups);
      setArchivedTabs((prev) => [...archivedCopies, ...prev]);
      setTabs(remaining);
      setTabGroups(nextGroups);
      setActiveTabId((cur) => ensureActiveValid(remaining, cur));

      const archivedIds = new Set(archivedCopies.map((a) => a.id));
      return () => {
        setArchivedTabs((prev) => prev.filter((a) => !archivedIds.has(a.id)));
        setTabGroups((gPrev) => {
          const restored = [...gPrev];
          pruned.forEach((p) => {
            if (!restored.some((x) => x.id === p.id)) restored.push(p);
          });
          return restored;
        });
        setTabs((tPrev) => {
          const existing = new Set(tPrev.map((x) => x.id));
          return [...tPrev, ...originals.filter((o) => !existing.has(o.id))];
        });
      };
    },
    [ensureActiveValid, pruneGroupsIfNeeded, tabGroups, tabs]
  );

  const closeAllTabsInMode = useCallback(
    (incognito: boolean): (() => void) | null => {
      const removedTabs = tabs.filter((t) => t.isIncognito === incognito);
      const removedGroups = tabGroups.filter((g) => g.incognito === incognito);
      if (removedTabs.length === 0 && removedGroups.length === 0) return null;
      const remainingTabs = tabs.filter((t) => t.isIncognito !== incognito);
      const remainingGroups = tabGroups.filter((g) => g.incognito !== incognito);
      setTabs(remainingTabs);
      setTabGroups(remainingGroups);
      setActiveTabId((cur) => ensureActiveValid(remainingTabs, cur));

      return () => {
        setTabGroups((gPrev) => {
          const existing = new Set(gPrev.map((x) => x.id));
          return [...gPrev, ...removedGroups.filter((g) => !existing.has(g.id))];
        });
        setTabs((tPrev) => {
          const existing = new Set(tPrev.map((x) => x.id));
          return [...tPrev, ...removedTabs.filter((t) => !existing.has(t.id))];
        });
      };
    },
    [ensureActiveValid, tabGroups, tabs]
  );

  const deleteTabGroupWithUndo = useCallback(
    (groupId: string): (() => void) | null => {
      const gIdx = tabGroups.findIndex((g) => g.id === groupId);
      if (gIdx < 0) return null;
      const group = tabGroups[gIdx];
      const groupTabs = tabs.filter((t) => !t.pinned && t.groupId === groupId);
      const remainingTabs = tabs.filter((t) => !(!t.pinned && t.groupId === groupId));
      setTabGroups((prev) => prev.filter((g) => g.id !== groupId));
      setTabs(remainingTabs);
      setActiveTabId((cur) => ensureActiveValid(remainingTabs, cur));

      return () => {
        setTabGroups((gPrev) => {
          if (gPrev.some((x) => x.id === group.id)) return gPrev;
          const copy = [...gPrev];
          copy.splice(Math.min(gIdx, copy.length), 0, group);
          return copy;
        });
        setTabs((tPrev) => {
          const existing = new Set(tPrev.map((x) => x.id));
          return [...tPrev, ...groupTabs.filter((t) => !existing.has(t.id))];
        });
      };
    },
    [ensureActiveValid, tabGroups, tabs]
  );

  const archiveTabGroupWithUndo = useCallback(
    (groupId: string): (() => void) | null => {
      const gIdx = tabGroups.findIndex((g) => g.id === groupId);
      if (gIdx < 0) return null;
      const group = tabGroups[gIdx];
      const groupTabs = tabs.filter((t) => !t.pinned && t.groupId === groupId);
      const now = Date.now();
      const archivedEntry: ArchivedTabGroup = {
        id: makeUid('ag'),
        name: group.name,
        color: group.color,
        incognito: group.incognito,
        archivedAtMs: now,
        tabs: groupTabs.map((t) => ({
          id: makeUid('at'),
          title: t.title,
          url: t.url,
          isHome: t.isHome,
          isIncognito: t.isIncognito,
          isDesktopMode: t.isDesktopMode,
          archivedAtMs: now,
        })),
      };
      const remainingTabs = tabs.filter((t) => !(!t.pinned && t.groupId === groupId));
      setArchivedTabGroups((prev) => [archivedEntry, ...prev]);
      setTabGroups((prev) => prev.filter((g) => g.id !== groupId));
      setTabs(remainingTabs);
      setActiveTabId((cur) => ensureActiveValid(remainingTabs, cur));

      return () => {
        setArchivedTabGroups((prev) => prev.filter((x) => x.id !== archivedEntry.id));
        setTabGroups((gPrev) => {
          if (gPrev.some((x) => x.id === group.id)) return gPrev;
          const copy = [...gPrev];
          copy.splice(Math.min(gIdx, copy.length), 0, group);
          return copy;
        });
        setTabs((tPrev) => {
          const existing = new Set(tPrev.map((x) => x.id));
          return [...tPrev, ...groupTabs.filter((t) => !existing.has(t.id))];
        });
      };
    },
    [ensureActiveValid, tabGroups, tabs]
  );

  const restoreArchivedTab = useCallback(
    (archivedId: string) => {
      const target = archivedTabs.find((a) => a.id === archivedId);
      if (!target) return;
      setArchivedTabs((prev) => prev.filter((a) => a.id !== archivedId));
      const newTab: BrowserTab = {
        id: allocTabId(),
        title: target.title,
        url: target.url,
        isHome: target.isHome,
        isIncognito: target.isIncognito,
        isDesktopMode: target.isDesktopMode,
        isLoading: false,
        progress: target.isHome ? 0 : 100,
        canGoBack: false,
        canGoForward: false,
        navHistory: target.isHome ? [] : [target.url],
        navIndex: target.isHome ? -1 : 0,
        pinned: false,
        groupId: null,
      };
      setTabs((prev) => [...prev, newTab]);
    },
    [archivedTabs]
  );

  const deleteArchivedTab = useCallback((archivedId: string) => {
    setArchivedTabs((prev) => prev.filter((a) => a.id !== archivedId));
  }, []);

  const restoreArchivedTabGroup = useCallback(
    (archivedGroupId: string) => {
      const entry = archivedTabGroups.find((g) => g.id === archivedGroupId);
      if (!entry) return;
      const newGroupId = makeUid('tg');
      setArchivedTabGroups((prev) => prev.filter((g) => g.id !== archivedGroupId));
      setTabGroups((prev) => [
        ...prev,
        {
          id: newGroupId,
          name: entry.name,
          color: entry.color,
          incognito: entry.incognito,
          collapsed: false,
        },
      ]);
      const restoredTabs: BrowserTab[] = entry.tabs.map((t) => ({
        id: allocTabId(),
        title: t.title,
        url: t.url,
        isHome: t.isHome,
        isIncognito: entry.incognito,
        isDesktopMode: t.isDesktopMode,
        isLoading: false,
        progress: t.isHome ? 0 : 100,
        canGoBack: false,
        canGoForward: false,
        navHistory: t.isHome ? [] : [t.url],
        navIndex: t.isHome ? -1 : 0,
        pinned: false,
        groupId: newGroupId,
      }));
      setTabs((prev) => [...prev, ...restoredTabs]);
    },
    [archivedTabGroups]
  );

  const deleteArchivedTabGroup = useCallback((archivedGroupId: string) => {
    setArchivedTabGroups((prev) => prev.filter((g) => g.id !== archivedGroupId));
  }, []);

  const clearAllTabArchive = useCallback(() => {
    setArchivedTabs([]);
    setArchivedTabGroups([]);
  }, []);

  // Bookmarks CRUD
  const addBookmark = useCallback(
    (title: string, url: string, folder: string, addToHomepage: boolean) => {
      const entry: BookmarkEntry = {
        id: `bm_${Date.now()}`,
        title: title.trim() || url,
        url: url.trim(),
        folder: folder.trim() || 'Root folder',
      };
      setBookmarks((prev) => {
        const next = [entry, ...prev];
        localStore.saveBookmarks(next);
        return next;
      });
      if (addToHomepage && entry.url) {
        updateSettings((s) => ({
          ...s,
          speedDial: [
            ...s.speedDial,
            { id: `sd_${Date.now()}`, title: entry.title.slice(0, 18), url: entry.url },
          ],
        }));
      }
      setIsAddBookmarkOpen(false);
      showStatus('Bookmark saved');
    },
    [showStatus, updateSettings]
  );

  const deleteBookmark = useCallback((id: string) => {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      localStore.saveBookmarks(next);
      return next;
    });
  }, []);

  // History CRUD
  const deleteHistory = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((h) => h.id !== id);
      localStore.saveHistory(next);
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStore.saveHistory([]);
    showStatus('History cleared');
  }, [showStatus]);

  // Saved pages CRUD
  const saveCurrentPage = useCallback(() => {
    if (activeTab.isHome || !activeTab.url) return;
    const entry: SavedPageEntry = {
      id: `sp_${Date.now()}`,
      title: activeTab.title || activeTab.url,
      url: activeTab.url,
      contentHtml: `<!doctype html><html><head><meta charset="utf-8"><title>${activeTab.title}</title></head><body style="font-family:system-ui;padding:24px;line-height:1.6"><h1>${activeTab.title}</h1><p>Saved offline snapshot of <a href="${activeTab.url}">${activeTab.url}</a></p><p>Captured on ${new Date().toLocaleString()}</p></body></html>`,
      timestampMs: Date.now(),
    };
    setSavedPages((prev) => {
      const next = [entry, ...prev];
      localStore.saveSavedPages(next);
      return next;
    });
    showStatus('Page saved offline');
  }, [activeTab, showStatus]);

  const deleteSavedPage = useCallback((id: string) => {
    setSavedPages((prev) => {
      const next = prev.filter((p) => p.id !== id);
      localStore.saveSavedPages(next);
      return next;
    });
  }, []);

  // Subtle completion chime (Web Audio) when downloadCompleteSound is enabled
  const playDownloadCompleteSound = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
      osc.onended = () => {
        ctx.close().catch(() => {});
      };
    } catch {
      // Ignore autoplay / unsupported audio errors
    }
  }, []);

  const buildPartsArray = (ratio: number, count: number, seed: string): number[] => {
    const n = [1, 2, 4, 8, 16].includes(count) ? count : 8;
    const s = seed.charCodeAt(seed.length - 1) || 1;
    return Array.from({ length: n }, (_, i) => {
      const wobble = Math.sin(i * 1.7 + s) * 0.12;
      return Math.max(0, Math.min(100, (ratio + wobble) * 100));
    });
  };

  // Downloads CRUD
  const downloadsRef = useRef<DownloadEntry[]>(downloads);
  useEffect(() => {
    downloadsRef.current = downloads;
  }, [downloads]);

  const simulateDownloadProgress = useCallback(
    (entryId: string, retryAttempt = 0, urlHint = '', startDone = 0, knownTotal = 0) => {
      const total = knownTotal > 0 ? knownTotal : 12_000_000 + Math.floor(Math.random() * 28_000_000);
      let done = Math.max(0, Math.min(total, startDone));
      const step = () => {
        const s = settingsRef.current;
        const currentEntry = downloadsRef.current.find((d) => d.id === entryId);
        const partsCandidate = currentEntry?.customParts ?? s.splitParts;
        const partsCount = [1, 2, 4, 8, 16].includes(partsCandidate) ? partsCandidate : 8;

        // Simulate transient network drop when URL contains ?fail or #fail
        const forceTransientFail = /([?#]|\/)fail\b/i.test(urlHint) && done > total * 0.2;
        if (forceTransientFail) {
          const retryCount =
            typeof currentEntry?.retryOverride === 'number' ? currentEntry.retryOverride : s.retryCount;
          const retryIntervalSec = s.retryIntervalSec;
          const canRetry = retryCount === 0 || retryAttempt < retryCount;
          if (canRetry) {
            const nextAttempt = retryAttempt + 1;
            const capLabel = retryCount === 0 ? '∞' : String(retryCount);
            const waitSec = Math.max(1, retryIntervalSec || 5);
            setDownloads((prev) => {
              const item = prev.find((d) => d.id === entryId);
              if (!item || item.status === 'Paused' || item.status === 'Cancelled' || item.status === 'Completed') return prev;
              const next = prev.map((d) =>
                d.id === entryId
                  ? { ...d, status: `Retrying (${nextAttempt}/${capLabel}) in ${waitSec}s`, speedBytesPerSec: 0 }
                  : d
              );
              localStore.saveDownloads(next);
              return next;
            });
            window.setTimeout(() => {
              setDownloads((prev) => {
                const item = prev.find((d) => d.id === entryId);
                if (!item || item.status === 'Paused' || item.status === 'Cancelled' || item.status === 'Completed') return prev;
                simulateDownloadProgress(entryId, nextAttempt, urlHint, done, total);
                return prev;
              });
            }, waitSec * 1000);
            return;
          }
          setDownloads((prev) => {
            const next = prev.map((d) =>
              d.id === entryId ? { ...d, status: 'Failed', speedBytesPerSec: 0 } : d
            );
            localStore.saveDownloads(next);
            return next;
          });
          return;
        }

        const globalCapBytes =
          s.downloadSpeedLimitEnabled && s.speedLimitKbps > 0
            ? s.speedLimitKbps * 1024
            : 14 * 1024 * 1024;
        const itemCapBytes =
          typeof currentEntry?.speedLimitMB === 'number' && currentEntry.speedLimitMB > 0
            ? currentEntry.speedLimitMB * 1024 * 1024
            : globalCapBytes;
        const speedCapBytes = Math.min(globalCapBytes, itemCapBytes);
        const rawSpeed = Math.max(
          420_000,
          Math.min(speedCapBytes, (2.2 + Math.random() * 6.8) * 1024 * 1024 * (partsCount >= 8 ? 1.15 : partsCount >= 4 ? 0.9 : 0.65))
        );
        const speed = Math.min(speedCapBytes, rawSpeed);
        done += Math.floor(speed * 0.45);

        if (done >= total) {
          let finished = false;
          setDownloads((prev) => {
            const item = prev.find((d) => d.id === entryId);
            if (!item || item.status === 'Paused' || item.status === 'Cancelled' || item.status === 'Completed') return prev;
            finished = true;
            const next = prev.map((d) =>
              d.id === entryId
                ? {
                    ...d,
                    status: 'Completed',
                    downloadedBytes: total,
                    totalBytes: total,
                    speedBytesPerSec: 0,
                    partsProgress: Array.from({ length: partsCount }, () => 100),
                  }
                : d
            );
            localStore.saveDownloads(next);
            return next;
          });
          if (finished && settingsRef.current.downloadCompleteSound) {
            playDownloadCompleteSound();
          }
          return;
        }

        let keepGoing = true;
        setDownloads((prev) => {
          const item = prev.find((d) => d.id === entryId);
          if (!item || item.status === 'Paused' || item.status === 'Cancelled' || item.status === 'Completed' || item.status.startsWith('Scheduled')) {
            keepGoing = false;
            return prev;
          }
          const ratio = done / total;
          return prev.map((d) =>
            d.id === entryId
              ? {
                  ...d,
                  status: 'Downloading',
                  downloadedBytes: done,
                  totalBytes: total,
                  speedBytesPerSec: Math.round(speed),
                  partsProgress: buildPartsArray(ratio, partsCount, entryId),
                }
              : d
          );
        });
        if (keepGoing) {
          window.setTimeout(step, 700);
        }
      };
      window.setTimeout(step, 350);
    },
    [playDownloadCompleteSound]
  );

  const startNewDownload = useCallback(
    (
      url: string,
      fileName: string,
      mimeType = 'application/octet-stream',
      scheduledAtMs = 0,
      scheduleLabel = '',
      opts?: NewDownloadOptions
    ) => {
      const id = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const safeName = fileName.trim() || url.split('/').pop()?.split('?')[0] || 'download.bin';
      const defaultPath = (opts?.basePath?.trim() || settings.defaultDownloadPath).replace(/\/+$/, '') || '/storage/emulated/0/Download/Breeze';
      const chosenParts = opts?.customParts && [1, 2, 4, 8, 16].includes(opts.customParts) ? opts.customParts : settings.splitParts;
      const partsCount = [1, 2, 4, 8, 16].includes(chosenParts) ? chosenParts : 8;
      const estTotal = opts?.estBytes && opts.estBytes > 0 ? Math.round(opts.estBytes) : -1;
      const entryStatus =
        scheduledAtMs > 0
          ? `Scheduled (${scheduleLabel})`
          : opts?.startPaused
            ? 'Paused'
            : 'Queued';
      const entry: DownloadEntry = {
        id,
        fileName: safeName,
        url,
        mimeType,
        status: entryStatus,
        timestampMs: Date.now(),
        downloadedBytes: 0,
        totalBytes: estTotal,
        speedBytesPerSec: 0,
        filePath: `${defaultPath}/${safeName}`,
        scheduledAtMs,
        resumable: opts?.resumable !== undefined ? opts.resumable : true,
        scheduleTime:
          opts?.scheduleTime ||
          (scheduledAtMs > 0
            ? (() => {
                const dt = new Date(scheduledAtMs);
                return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
              })()
            : settings.defaultScheduleTime),
        partsProgress: Array.from({ length: partsCount }, () => 0),
        sourceUrl: activeTab.isHome ? undefined : activeTab.url,
        customParts: opts?.customParts,
        speedLimitMB: opts?.speedLimitMB,
        retryOverride: opts?.retryOverride,
        fileExt: opts?.fileExt,
      };
      setDownloads((prev) => {
        const next = [entry, ...prev];
        localStore.saveDownloads(next);
        return next;
      });
      setPendingDownload(null);
      if (scheduledAtMs > 0) {
        showStatus(`Scheduled: ${safeName} (${scheduleLabel})`);
      } else if (opts?.startPaused) {
        showStatus(`Added to Downloads (paused): ${safeName}`);
      } else {
        showStatus(`Downloading ${safeName}`);
        simulateDownloadProgress(id, 0, url, 0, estTotal > 0 ? estTotal : 0);
      }
    },
    [settings.defaultDownloadPath, settings.defaultScheduleTime, settings.splitParts, activeTab.isHome, activeTab.url, showStatus, simulateDownloadProgress]
  );

  const pauseDownload = useCallback((entry: DownloadEntry) => {
    setDownloads((prev) => {
      const next = prev.map((d) =>
        d.id === entry.id ? { ...d, status: 'Paused', speedBytesPerSec: 0 } : d
      );
      localStore.saveDownloads(next);
      return next;
    });
  }, []);

  const resumeDownload = useCallback(
    (entry: DownloadEntry) => {
      setDownloads((prev) => {
        const next = prev.map((d) =>
          d.id === entry.id ? { ...d, status: 'Downloading', scheduledAtMs: 0 } : d
        );
        localStore.saveDownloads(next);
        return next;
      });
      simulateDownloadProgress(entry.id, 0, entry.url, entry.downloadedBytes, entry.totalBytes);
    },
    [simulateDownloadProgress]
  );

  const pauseAllDownloads = useCallback(() => {
    setDownloads((prev) => {
      const next = prev.map((d) =>
        d.status === 'Downloading' || d.status === 'Queued' || d.status.startsWith('Retrying')
          ? { ...d, status: 'Paused', speedBytesPerSec: 0 }
          : d
      );
      localStore.saveDownloads(next);
      return next;
    });
  }, []);

  const resumeAllDownloads = useCallback(() => {
    const toResume: DownloadEntry[] = [];
    setDownloads((prev) => {
      const next = prev.map((d) => {
        if (d.status === 'Paused' || d.status === 'Failed') {
          toResume.push(d);
          return { ...d, status: 'Downloading', scheduledAtMs: 0 };
        }
        return d;
      });
      localStore.saveDownloads(next);
      return next;
    });
    toResume.forEach((d) => simulateDownloadProgress(d.id, 0, d.url, d.downloadedBytes, d.totalBytes));
  }, [simulateDownloadProgress]);

  const updateDownloadUrl = useCallback((id: string, newUrl: string) => {
    const trimmed = newUrl.trim();
    if (!trimmed) return;
    setDownloads((prev) => {
      const next = prev.map((d) => (d.id === id ? { ...d, url: trimmed } : d));
      localStore.saveDownloads(next);
      return next;
    });
  }, []);

  const renameDownload = useCallback((id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setDownloads((prev) => {
      const next = prev.map((d) => {
        if (d.id !== id) return d;
        const slashIdx = d.filePath.lastIndexOf('/');
        const dir = slashIdx >= 0 ? d.filePath.slice(0, slashIdx) : '/storage/emulated/0/Download/Breeze';
        return { ...d, fileName: trimmed, filePath: `${dir}/${trimmed}` };
      });
      localStore.saveDownloads(next);
      return next;
    });
  }, []);

  const redownloadEntry = useCallback(
    (entry: DownloadEntry) => {
      const partsCount = [1, 2, 4, 8, 16].includes(settingsRef.current.splitParts) ? settingsRef.current.splitParts : 8;
      setDownloads((prev) => {
        const next = prev.map((d) =>
          d.id === entry.id
            ? {
                ...d,
                status: 'Downloading',
                downloadedBytes: 0,
                speedBytesPerSec: 0,
                scheduledAtMs: 0,
                partsProgress: Array.from({ length: partsCount }, () => 0),
                timestampMs: Date.now(),
              }
            : d
        );
        localStore.saveDownloads(next);
        return next;
      });
      simulateDownloadProgress(entry.id, 0, entry.url, 0, entry.totalBytes);
    },
    [simulateDownloadProgress]
  );

  const replaceDownloadFlag = useCallback((id: string) => {
    setDownloads((prev) => {
      const next = prev.map((d) => (d.id === id ? { ...d, replaceExisting: true } : d));
      localStore.saveDownloads(next);
      return next;
    });
  }, []);

  const updateDownloadScheduleTime = useCallback((id: string, hhmm: string) => {
    const [rawH, rawM] = (hhmm || '02:00').split(':');
    const h = Math.max(0, Math.min(23, Number.parseInt(rawH || '2', 10) || 0));
    const m = Math.max(0, Math.min(59, Number.parseInt(rawM || '0', 10) || 0));
    const target = new Date();
    target.setHours(h, m, 0, 0);
    if (target.getTime() <= Date.now()) target.setDate(target.getDate() + 1);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const label = `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
    setDownloads((prev) => {
      const next = prev.map((d) =>
        d.id === id
          ? {
              ...d,
              scheduleTime: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
              scheduledAtMs: target.getTime(),
              status: `Scheduled (${label})`,
            }
          : d
      );
      localStore.saveDownloads(next);
      return next;
    });
  }, []);

  // Automatic scheduler: trigger due scheduled downloads every 15 seconds when auto-start is enabled
  useEffect(() => {
    if (!settings.scheduleDownloadEnabled) return;
    const checkDue = () => {
      const now = Date.now();
      const due = downloads.filter(
        (d) => d.status.startsWith('Scheduled') && d.scheduledAtMs > 0 && d.scheduledAtMs <= now
      );
      due.forEach((item) => {
        showStatus(`Scheduled download started: ${item.fileName}`);
        resumeDownload(item);
      });
    };
    checkDue();
    const timer = window.setInterval(checkDue, 15000);
    return () => window.clearInterval(timer);
  }, [downloads, resumeDownload, settings.scheduleDownloadEnabled, showStatus]);

  const cancelDownload = useCallback((entry: DownloadEntry) => {
    setDownloads((prev) => {
      const next = prev.map((d) =>
        d.id === entry.id ? { ...d, status: 'Cancelled', speedBytesPerSec: 0 } : d
      );
      localStore.saveDownloads(next);
      return next;
    });
  }, []);

  const deleteDownloads = useCallback(
    (ids: string[], fromStorage = true) => {
      const idSet = new Set(ids);
      setDownloads((prev) => {
        const next = prev.filter((d) => !idSet.has(d.id));
        localStore.saveDownloads(next);
        return next;
      });
      showStatus(
        fromStorage
          ? `Deleted ${ids.length} item(s) from storage`
          : `Removed ${ids.length} item(s) from list`
      );
    },
    [showStatus]
  );

  // Scripts CRUD
  const addScript = useCallback((name: string, matchPattern: string, jsCode: string) => {
    const entry: UserScriptEntry = {
      id: `sc_${Date.now()}`,
      name,
      matchPattern: matchPattern || '*',
      jsCode,
      enabled: true,
    };
    setScripts((prev) => {
      const next = [entry, ...prev];
      localStore.saveScripts(next);
      return next;
    });
  }, []);

  const toggleScript = useCallback((id: string) => {
    setScripts((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s));
      localStore.saveScripts(next);
      return next;
    });
  }, []);

  const deleteScript = useCallback((id: string) => {
    setScripts((prev) => {
      const next = prev.filter((s) => s.id !== id);
      localStore.saveScripts(next);
      return next;
    });
  }, []);

  // Custom search engines CRUD
  const addCustomEngine = useCallback(
    (name: string, urlTemplate: string) => {
      const entry: CustomSearchEngine = {
        id: `ce_${Date.now()}`,
        name: name.trim(),
        urlTemplate: urlTemplate.trim(),
      };
      setCustomEngines((prev) => {
        const next = [...prev, entry];
        localStore.saveCustomEngines(next);
        return next;
      });
      updateSettings((s) => ({ ...s, activeCustomEngineId: entry.id }));
      showStatus(`Added ${entry.name}`);
    },
    [showStatus, updateSettings]
  );

  const updateCustomEngine = useCallback((id: string, name: string, urlTemplate: string) => {
    setCustomEngines((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, name: name.trim(), urlTemplate: urlTemplate.trim() } : c));
      localStore.saveCustomEngines(next);
      return next;
    });
  }, []);

  const deleteCustomEngine = useCallback(
    (id: string) => {
      setCustomEngines((prev) => {
        const next = prev.filter((c) => c.id !== id);
        localStore.saveCustomEngines(next);
        return next;
      });
      if (settings.activeCustomEngineId === id) {
        updateSettings((s) => ({ ...s, activeCustomEngineId: '' }));
      }
    },
    [settings.activeCustomEngineId, updateSettings]
  );

  // Site config CRUD
  const saveSiteConfig = useCallback(
    (cfg: SiteConfig) => {
      const cleanHost = cfg.host.trim().toLowerCase();
      if (!cleanHost) return;
      const nextCfg = { ...cfg, host: cleanHost };
      setSiteConfigs((prev) => {
        const next = [nextCfg, ...prev.filter((c) => c.host.toLowerCase() !== cleanHost)];
        localStore.saveSiteConfigs(next);
        return next;
      });
      showStatus(`Saved config for ${cleanHost}`);
    },
    [showStatus]
  );

  const deleteSiteConfig = useCallback((host: string) => {
    setSiteConfigs((prev) => {
      const next = prev.filter((c) => c.host.toLowerCase() !== host.toLowerCase());
      localStore.saveSiteConfigs(next);
      return next;
    });
  }, []);

  const saveSiteException = useCallback(
    (settingKey: SiteSettingKey, host: string, value: string) => {
      const cleanHost = host.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
      if (!cleanHost) return;
      setSiteExceptions((prev) => {
        const filtered = prev.filter(
          (e) => !(e.settingKey === settingKey && e.host.toLowerCase() === cleanHost)
        );
        const next: SiteExceptionEntry[] = [
          { id: `se_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, settingKey, host: cleanHost, value },
          ...filtered,
        ];
        localStore.saveSiteExceptions(next);
        return next;
      });
      showStatus(`Exception saved for ${cleanHost}`);
    },
    [showStatus]
  );

  const deleteSiteException = useCallback((id: string) => {
    setSiteExceptions((prev) => {
      const next = prev.filter((e) => e.id !== id);
      localStore.saveSiteExceptions(next);
      return next;
    });
  }, []);

  const isAdBlockEnabledForHost = useCallback(
    (host: string): boolean => {
      const override = siteConfigs.find((c) => c.host.toLowerCase() === host.toLowerCase())?.adBlockEnabled;
      return override ?? settings.adBlockEnabled;
    },
    [settings.adBlockEnabled, siteConfigs]
  );

  const setAdBlockForHost = useCallback(
    (host: string, enabled: boolean) => {
      const clean = host.trim().toLowerCase();
      if (!clean) return;
      const existing = siteConfigs.find((c) => c.host.toLowerCase() === clean);
      saveSiteConfig(existing ? { ...existing, adBlockEnabled: enabled } : { host: clean, adBlockEnabled: enabled });
    },
    [saveSiteConfig, siteConfigs]
  );

  // Blocked element rules
  const addBlockedElement = useCallback(
    (host: string, selector: string): string => {
      const entry: BlockedElementRule = {
        id: `be_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        host: host.trim().toLowerCase() || '*',
        cssSelector: selector.trim(),
        createdAtMs: Date.now(),
      };
      setBlockedElements((prev) => {
        const next = [entry, ...prev];
        localStore.saveBlockedElements(next);
        return next;
      });
      showStatus(`Element blocked on ${entry.host}`);
      return entry.id;
    },
    [showStatus]
  );

  const removeBlockedElement = useCallback((id: string) => {
    setBlockedElements((prev) => {
      const next = prev.filter((b) => b.id !== id);
      localStore.saveBlockedElements(next);
      return next;
    });
  }, []);

  // Filter subscriptions
  const toggleSubscription = useCallback((id: string, enabled: boolean) => {
    setSubscriptions((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, enabled } : s));
      localStore.saveSubscriptions(next);
      return next;
    });
  }, []);

  const addSubscription = useCallback(
    (name: string, url: string) => {
      const entry: FilterSubscription = {
        id: `sub_${Date.now()}`,
        name: name.trim(),
        url: url.trim(),
        enabled: true,
        ruleCount: 0,
        lastUpdatedMs: 0,
      };
      setSubscriptions((prev) => {
        const next = [...prev, entry];
        localStore.saveSubscriptions(next);
        return next;
      });
      showStatus(`Added subscription: ${entry.name}`);
    },
    [showStatus]
  );

  const removeSubscription = useCallback((id: string) => {
    setSubscriptions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      localStore.saveSubscriptions(next);
      return next;
    });
  }, []);

  const refreshSubscription = useCallback(
    async (id: string) => {
      const sub = subscriptions.find((s) => s.id === id);
      if (!sub) return;
      try {
        const res = await fetch(sub.url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const domains = text
          .split(/\r?\n/)
          .map(normalizeFilterDomain)
          .filter((x): x is string => Boolean(x))
          .slice(0, 20000);
        sharedAdBlockEngine.setSubscriptionDomains(domains);
        setSubscriptions((prev) => {
          const next = prev.map((s) =>
            s.id === id ? { ...s, ruleCount: domains.length, lastUpdatedMs: Date.now() } : s
          );
          localStore.saveSubscriptions(next);
          return next;
        });
        showStatus(`Updated ${sub.name} (${domains.length} rules)`);
      } catch {
        showStatus(`Browser CORS blocked fetching ${sub.name}; built-in & custom rules remain active`);
      }
    },
    [showStatus, subscriptions]
  );

  // Password manager CRUD
  const addCredential = useCallback(
    (host: string, username: string, password: string) => {
      const entry: SavedCredential = {
        id: `pw_${Date.now()}`,
        host: host.trim(),
        username: username.trim(),
        password,
        updatedAtMs: Date.now(),
      };
      setSavedCredentials((prev) => {
        const next = [entry, ...prev];
        localStore.saveCredentials(next);
        return next;
      });
      showStatus('Credential saved');
    },
    [showStatus]
  );

  const updateCredential = useCallback(
    (id: string, host: string, username: string, password: string) => {
      setSavedCredentials((prev) => {
        const next = prev.map((c) =>
          c.id === id
            ? { ...c, host: host.trim(), username: username.trim(), password, updatedAtMs: Date.now() }
            : c
        );
        localStore.saveCredentials(next);
        return next;
      });
      showStatus('Credential updated');
    },
    [showStatus]
  );

  const deleteCredential = useCallback((id: string) => {
    setSavedCredentials((prev) => {
      const next = prev.filter((c) => c.id !== id);
      localStore.saveCredentials(next);
      return next;
    });
  }, []);

  const importPasswordsCsv = useCallback(
    (csvText: string): number => {
      const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length === 0) return 0;

      const parseCsvLine = (line: string): string[] => {
        const cols: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (inQuotes) {
            if (ch === '"' && line[i + 1] === '"') {
              cur += '"';
              i++;
            } else if (ch === '"') {
              inQuotes = false;
            } else {
              cur += ch;
            }
          } else if (ch === '"') {
            inQuotes = true;
          } else if (ch === ',') {
            cols.push(cur);
            cur = '';
          } else {
            cur += ch;
          }
        }
        cols.push(cur);
        return cols;
      };

      const first = parseCsvLine(lines[0]).map((c) => c.trim().toLowerCase());
      const hasHeader =
        first.includes('url') || first.includes('username') || first.includes('password') || first.includes('host');
      const startIdx = hasHeader ? 1 : 0;
      const urlIdx = hasHeader ? Math.max(first.indexOf('url'), first.indexOf('host')) : 1;
      const nameIdx = hasHeader ? first.indexOf('name') : 0;
      const userIdx = hasHeader ? first.indexOf('username') : 2;
      const passIdx = hasHeader ? first.indexOf('password') : 3;

      const imported: SavedCredential[] = [];
      for (let i = startIdx; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const rawHost = (cols[urlIdx >= 0 ? urlIdx : nameIdx >= 0 ? nameIdx : 0] ?? '').trim();
        const host = rawHost.replace(/^https?:\/\//i, '').split('/')[0] || cols[nameIdx]?.trim() || '';
        const username = (cols[userIdx >= 0 ? userIdx : 1] ?? '').trim();
        const password = cols[passIdx >= 0 ? passIdx : 2] ?? '';
        if (!host || (!username && !password)) continue;
        imported.push({
          id: `pw_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
          host,
          username,
          password,
          updatedAtMs: Date.now(),
        });
      }

      if (imported.length > 0) {
        setSavedCredentials((prev) => {
          const next = [...imported, ...prev];
          localStore.saveCredentials(next);
          return next;
        });
        showStatus(`Imported ${imported.length} password(s)`);
      } else {
        showStatus('No valid password entries found in CSV');
      }
      return imported.length;
    },
    [showStatus]
  );

  const exportPasswordsCsv = useCallback((): string => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = ['name,url,username,password'];
    savedCredentials.forEach((c) => {
      const url = c.host.startsWith('http') ? c.host : `https://${c.host}`;
      rows.push([esc(c.host), esc(url), esc(c.username), esc(c.password)].join(','));
    });
    return rows.join('\n');
  }, [savedCredentials]);

  const addNeverSaveHost = useCallback(
    (host: string) => {
      const clean = host.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
      if (!clean) return;
      updateSettings((s) => ({
        ...s,
        neverSavePasswordHosts: s.neverSavePasswordHosts.includes(clean)
          ? s.neverSavePasswordHosts
          : [clean, ...s.neverSavePasswordHosts],
      }));
      showStatus(`Added ${clean} to excluded sites`);
    },
    [showStatus, updateSettings]
  );

  const removeNeverSaveHost = useCallback(
    (host: string) => {
      updateSettings((s) => ({
        ...s,
        neverSavePasswordHosts: s.neverSavePasswordHosts.filter((h) => h !== host),
      }));
    },
    [updateSettings]
  );

  // Toolbar gestures CRUD
  const updateToolbarGesture = useCallback(
    (buttonId: string, longPressAction?: string, swipeAction?: string) => {
      setToolbarGestures((prev) => {
        const exists = prev.some((g) => g.buttonId === buttonId);
        const next = exists
          ? prev.map((g) =>
              g.buttonId === buttonId
                ? {
                    ...g,
                    longPressAction: longPressAction ?? g.longPressAction,
                    swipeAction: swipeAction ?? g.swipeAction,
                  }
                : g
            )
          : [...prev, { buttonId, longPressAction: longPressAction ?? 'none', swipeAction: swipeAction ?? 'none' }];
        localStore.saveToolbarGestures(next);
        return next;
      });
    },
    []
  );

  const resetToolbarGestures = useCallback(() => {
    setToolbarGestures(DEFAULT_TOOLBAR_GESTURES);
    localStore.saveToolbarGestures(DEFAULT_TOOLBAR_GESTURES);
    showStatus('Toolbar gestures reset');
  }, [showStatus]);

  // Keyboard shortcuts CRUD
  const setKeyboardShortcut = useCallback(
    (mapping: KeyboardShortcutMapping, replaceConflict = true): string | null => {
      const conflict = keyboardShortcuts.find(
        (k) =>
          k.actionId !== mapping.actionId &&
          k.key.toLowerCase() === mapping.key.toLowerCase() &&
          k.ctrl === mapping.ctrl &&
          k.alt === mapping.alt &&
          k.shift === mapping.shift
      );
      if (conflict && !replaceConflict) return conflict.actionId;
      const next = [
        ...keyboardShortcuts.filter(
          (k) =>
            k.actionId !== mapping.actionId &&
            !(replaceConflict && conflict && k.actionId === conflict.actionId)
        ),
        mapping,
      ];
      setKeyboardShortcuts(next);
      localStore.saveKeyboardShortcuts(next);
      return null;
    },
    [keyboardShortcuts]
  );

  const removeKeyboardShortcut = useCallback((actionId: string) => {
    setKeyboardShortcuts((prev) => {
      const next = prev.filter((k) => k.actionId !== actionId);
      localStore.saveKeyboardShortcuts(next);
      return next;
    });
  }, []);

  const resetKeyboardShortcuts = useCallback(() => {
    setKeyboardShortcuts(DEFAULT_KEYBOARD_SHORTCUTS);
    localStore.saveKeyboardShortcuts(DEFAULT_KEYBOARD_SHORTCUTS);
    showStatus('Keyboard shortcuts reset');
  }, [showStatus]);

  // Clear data
  const clearData = useCallback(
    (cache: boolean, form: boolean, webStorage: boolean, cookies: boolean) => {
      if (cookies) localStore.clearAllCookies();
      if (webStorage) {
        setHistory([]);
        localStore.saveHistory([]);
      }
      const cleared = [
        cache && 'cache',
        form && 'form data',
        webStorage && 'web storage',
        cookies && 'cookies',
      ].filter(Boolean);
      showStatus(cleared.length ? `Cleared: ${cleared.join(', ')}` : 'Nothing selected');
    },
    [showStatus]
  );

  const clearDataGranular = useCallback(
    (opts: {
      range: 'hour' | 'day' | 'week' | 'month' | 'all';
      cookies: boolean;
      loginStatus: boolean;
      history: boolean;
      cache: boolean;
      searchHistory: boolean;
      downloads: boolean;
    }) => {
      const now = Date.now();
      const cutoff =
        opts.range === 'hour'
          ? now - 60 * 60 * 1000
          : opts.range === 'day'
            ? now - 24 * 60 * 60 * 1000
            : opts.range === 'week'
              ? now - 7 * 24 * 60 * 60 * 1000
              : opts.range === 'month'
                ? now - 28 * 24 * 60 * 60 * 1000
                : 0;

      if (opts.cookies || opts.loginStatus) {
        localStore.clearAllCookies();
      }
      if (opts.history || opts.searchHistory) {
        setHistory((prev) => {
          const next = cutoff === 0
            ? []
            : prev.filter((h) => h.timestampMs < cutoff);
          localStore.saveHistory(next);
          return next;
        });
      }
      if (opts.downloads) {
        setDownloads((prev) => {
          const next = cutoff === 0
            ? []
            : prev.filter((d) => d.timestampMs < cutoff);
          localStore.saveDownloads(next);
          return next;
        });
      }
      const cleared = [
        opts.cookies && 'cookies',
        opts.loginStatus && 'login status',
        opts.history && 'history',
        opts.cache && 'app cache',
        opts.searchHistory && 'search history',
        opts.downloads && 'downloads',
      ].filter(Boolean);
      const rangeLbl =
        opts.range === 'hour'
          ? 'last hour'
          : opts.range === 'day'
            ? 'last 24 hours'
            : opts.range === 'week'
              ? 'last 7 days'
              : opts.range === 'month'
                ? 'last 4 weeks'
                : 'all time';
      showStatus(
        cleared.length
          ? `Cleared ${cleared.join(', ')} (${rangeLbl})`
          : 'Nothing selected to delete'
      );
    },
    [showStatus]
  );

  // Backup / Restore JSON
  const buildBackupJson = useCallback((): string => {
    return JSON.stringify(
      {
        settings,
        bookmarks,
        scripts,
        customFilters: settings.customFilters,
        exported_at: Date.now(),
      },
      null,
      2
    );
  }, [bookmarks, scripts, settings]);

  const importBackupJson = useCallback(
    (raw: string): boolean => {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.settings && typeof parsed.settings === 'object') {
          updateSettings((prev) => ({
            ...prev,
            ...parsed.settings,
            homepage: { ...prev.homepage, ...(parsed.settings.homepage ?? {}) },
          }));
        }
        if (Array.isArray(parsed.bookmarks)) {
          setBookmarks(parsed.bookmarks);
          localStore.saveBookmarks(parsed.bookmarks);
        }
        if (Array.isArray(parsed.scripts)) {
          setScripts(parsed.scripts);
          localStore.saveScripts(parsed.scripts);
        }
        if (typeof parsed.customFilters === 'string') {
          updateSettings((s) => ({ ...s, customFilters: parsed.customFilters }));
        }
        showStatus('Backup restored');
        return true;
      } catch {
        showStatus('Invalid backup JSON file');
        return false;
      }
    },
    [showStatus, updateSettings]
  );

  const navigateRoute = useCallback((nextRoute: BrowserRoute) => {
    setRoute(nextRoute);
    setIsOverflowMenuOpen(false);
    setIsToolsSheetOpen(false);
    setIsTabSwitcherOpen(false);
  }, []);

  const setWallpaper = useCallback((dataUrl: string) => {
    setHomeBgImage(dataUrl);
    localStore.saveHomeBg(dataUrl);
  }, []);

  const resetMainMenuOrder = useCallback(() => {
    updateSettings((s) => ({ ...s, mainMenuOrder: [...DEFAULT_MAIN_MENU_ORDER] }));
    showStatus('Main menu reset to default');
  }, [showStatus, updateSettings]);

  const resetContextMenuOrder = useCallback(() => {
    updateSettings((s) => ({ ...s, contextMenuOrder: [...DEFAULT_CONTEXT_MENU_ORDER] }));
    showStatus('Context menu reset to default');
  }, [showStatus, updateSettings]);

  const resetToolsOrder = useCallback(() => {
    updateSettings((s) => ({ ...s, toolsOrder: [...DEFAULT_TOOLS_ORDER] }));
    showStatus('Tools order reset');
  }, [showStatus, updateSettings]);

  return {
    settings,
    updateSettings,
    setThemeMode,
    setSearchEngine,
    switchSearchEngineAndRequery,
    resolveSearchUrl,
    extractSearchQueryFromUrl,
    tabs,
    activeTab,
    activeTabId,
    setActiveTabId,
    route,
    navigateRoute,
    bookmarks,
    addBookmark,
    deleteBookmark,
    history,
    deleteHistory,
    clearHistory,
    savedPages,
    saveCurrentPage,
    deleteSavedPage,
    downloads,
    pendingDownload,
    setPendingDownload,
    startNewDownload,
    pauseDownload,
    resumeDownload,
    pauseAllDownloads,
    resumeAllDownloads,
    updateDownloadUrl,
    renameDownload,
    redownloadEntry,
    replaceDownloadFlag,
    updateDownloadScheduleTime,
    cancelDownload,
    deleteDownloads,
    scripts,
    addScript,
    toggleScript,
    deleteScript,
    customEngines,
    addCustomEngine,
    updateCustomEngine,
    deleteCustomEngine,
    siteConfigs,
    saveSiteConfig,
    deleteSiteConfig,
    siteExceptions,
    saveSiteException,
    deleteSiteException,
    isAdBlockEnabledForHost,
    setAdBlockForHost,
    blockedElements,
    addBlockedElement,
    removeBlockedElement,
    subscriptions,
    toggleSubscription,
    addSubscription,
    removeSubscription,
    refreshSubscription,
    toolbarGestures,
    updateToolbarGesture,
    resetToolbarGestures,
    keyboardShortcuts,
    setKeyboardShortcut,
    removeKeyboardShortcut,
    resetKeyboardShortcuts,
    homeBgImage,
    setWallpaper,
    savedCredentials,
    addCredential,
    updateCredential,
    deleteCredential,
    importPasswordsCsv,
    exportPasswordsCsv,
    addNeverSaveHost,
    removeNeverSaveHost,
    adBlockTotalCount,
    adBlockBytesSaved,
    isOmniboxOpen,
    setIsOmniboxOpen,
    omniboxQuery,
    setOmniboxQuery,
    suggestions,
    openOmnibox,
    submitInput,
    loadUrlInActiveTab,
    openHomeInActiveTab,
    goBackInActiveTab,
    goForwardInActiveTab,
    reloadActiveTab,
    createNewTab,
    openUrlInNewTab,
    closeTab,
    undoCloseTab,
    undoCloseTabTitle,
    dismissUndoToast: () => setUndoCloseTabTitle(null),
    selectNextTab,
    selectPrevTab,
    toggleDesktopForActiveTab,
    toggleReaderMode,
    tabGroups,
    archivedTabs,
    archivedTabGroups,
    togglePinTab,
    setTabsPinned,
    createTabGroup,
    updateTabGroup,
    toggleTabGroupCollapsed,
    moveTabsToGroup,
    ungroupAllInGroup,
    reorderTabs,
    moveTabIntoGroup,
    reorderTabGroups,
    deleteTabWithUndo,
    deleteTabsBulkWithUndo,
    archiveTabsWithUndo,
    closeAllTabsInMode,
    deleteTabGroupWithUndo,
    archiveTabGroupWithUndo,
    restoreArchivedTab,
    deleteArchivedTab,
    restoreArchivedTabGroup,
    deleteArchivedTabGroup,
    clearAllTabArchive,
    isOverflowMenuOpen,
    setIsOverflowMenuOpen,
    isTabSwitcherOpen,
    setIsTabSwitcherOpen,
    isToolsSheetOpen,
    setIsToolsSheetOpen,
    isGrabberOpen,
    setIsGrabberOpen,
    isAddBookmarkOpen,
    setIsAddBookmarkOpen,
    isFindInPageOpen,
    setIsFindInPageOpen,
    findQuery,
    setFindQuery,
    findActiveOrdinal,
    setFindActiveOrdinal,
    findTotalMatches,
    setFindTotalMatches,
    statusMessage,
    showStatus,
    dismissStatus: () => setStatusMessage(null),
    toolbarsHiddenByScroll,
    setToolbarsHiddenByScroll,
    clearData,
    clearDataGranular,
    buildBackupJson,
    importBackupJson,
    resetMainMenuOrder,
    resetContextMenuOrder,
    resetToolsOrder,
  };
}
