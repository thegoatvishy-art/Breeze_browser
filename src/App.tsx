import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BottomNavBar,
  FindInPageBar,
  HorizontalTabStrip,
  OmniboxOverlay,
  SearchEngineToolbar,
  TabCounterButton,
  ToolbarIconButton,
  VishTwoStateSearchCore,
} from './components/BrowserChrome';
import {
  AddBookmarkDialog,
  ClearDataDialog,
  countGrabberMedia,
  GrabberDialog,
  MenuGridAction,
  OverflowMenuSheet,
  SiteCertificateDialog,
  SiteCookiesDialog,
  TranslatePageDialog,
  UpdateAvailableDialog,
} from './components/BrowserSheets';
import { TabManagerView } from './components/TabManagerView';
import { ElementPickerOverlay } from './components/ElementPickerOverlay';
import { NewDownloadPopup } from './components/NewDownloadPopup';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { BreezeVideoPlayer } from './components/BreezeVideoPlayer';
import { HomepageCanvas } from './components/HomepageCanvas';
import { SearchResultsView } from './components/SearchResultsView';
import { VishIcon } from './components/VishIcon';
import { extractHost } from './core/vishUrl';
import { LibraryScreen } from './screens/LibraryScreens';
import { DownloadsManagerScreen } from './screens/DownloadsManagerScreen';
import {
  CustomizeMainMenuScreen,
  SettingsBackupScreen,
  SettingsContextMenuScreen,
  SettingsCustomizationHubScreen,
  SettingsDataSaverScreen,
  SettingsGesturesScreen,
  SettingsKeyboardShortcutsScreen,
  SettingsReaderModeScreen,
} from './screens/SettingsExtraScreens';
import { SettingsPasswordsScreen } from './screens/PasswordManagerScreen';
import { SettingsSiteConfigScreen } from './screens/SiteConfigScreen';
import { SettingsTabsScreen } from './screens/SettingsTabsScreen';
import { mainMenuItemIcon, mainMenuItemLabel } from './screens/SettingsHelpers';
import {
  SettingsAboutScreen,
  SettingsAdBlockScreen,
  SettingsAdvancedScreen,
  SettingsDownloadsScreen,
  SettingsGeneralScreen,
  SettingsHomeScreen,
  SettingsHomepageScreen,
  SettingsNightModeScreen,
  SettingsPrivacyScreen,
  SettingsScriptsScreen,
  SettingsSearchScreen,
  SettingsToolbarsScreen,
  SettingsUpdatesScreen,
  SettingsUserAgentScreen,
} from './screens/SettingsScreens';
import {
  AppReleaseInfo,
  checkForAppUpdate,
  loadUpdateState,
  PersistedUpdateState,
  PREVIEW_RELEASE,
  saveUpdateState,
  SUPPORT_LINKS,
} from './state/appUpdates';
import { BrowserRoute } from './state/extraDataModels';
import { getSearchEngineMeta, SEARCH_ENGINES, ThemeMode, ToolbarUiMode } from './state/settingsModels';
import { useBrowserState } from './state/useBrowserState';

export function App() {
  const b = useBrowserState();
  const [showCookiesDialog, setShowCookiesDialog] = useState(false);
  const [showCertDialog, setShowCertDialog] = useState(false);
  const [showClearDataModal, setShowClearDataModal] = useState(false);
  const [showTranslateModal, setShowTranslateModal] = useState(false);
  const [tabAnimClass, setTabAnimClass] = useState<'vish-tab-next' | 'vish-tab-prev' | 'vish-fade-in'>('vish-fade-in');
  const [isLandscape, setIsLandscape] = useState(() => window.innerWidth > window.innerHeight && window.innerWidth >= 700);
  const [isWideViewport, setIsWideViewport] = useState(() => window.innerWidth >= 840);
  const [isDesktopWidth, setIsDesktopWidth] = useState(() => window.innerWidth >= 960);
  const downloadsSettingsOriginRef = useRef<'downloads' | 'settings' | 'grabber'>('settings');
  const tabSettingsOriginRef = useRef<'customization' | 'tab_manager'>('customization');
  const [focusGrabberSettingsSeq, setFocusGrabberSettingsSeq] = useState(0);
  const [downloadsTabRequest, setDownloadsTabRequest] = useState<{ tab: 0 | 1 | 2; seq: number } | null>(null);
  const [updateState, setUpdateState] = useState<PersistedUpdateState>(() => loadUpdateState());
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckStatus, setUpdateCheckStatus] = useState<'idle' | 'up_to_date' | 'update_available' | 'unavailable'>(() =>
    loadUpdateState().availableRelease ? 'update_available' : 'idle'
  );
  const [activeUpdatePopup, setActiveUpdatePopup] = useState<AppReleaseInfo | null>(null);
  const [isElementPickerOpen, setIsElementPickerOpen] = useState(false);
  const [isVideoPlayerOpen, setIsVideoPlayerOpen] = useState(false);
  const [interceptedVideo, setInterceptedVideo] = useState<{ src: string; title: string; time: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const savedIframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoCheckRanRef = useRef(false);

  const persistUpdateState = (updater: PersistedUpdateState | ((prev: PersistedUpdateState) => PersistedUpdateState)) => {
    setUpdateState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveUpdateState(next);
      return next;
    });
  };

  const runUpdateCheck = async (manual: boolean) => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    const outcome = await checkForAppUpdate();
    const nowMs = Date.now();
    setCheckingUpdate(false);

    if (outcome.status === 'update_available') {
      setUpdateCheckStatus('update_available');
      persistUpdateState((prev) => ({
        ...prev,
        lastCheckedMs: nowMs,
        availableRelease: outcome.release,
      }));
      if (manual) {
        b.showStatus(`Update v${outcome.release.version} is available`);
      }
    } else if (outcome.status === 'up_to_date') {
      setUpdateCheckStatus('up_to_date');
      persistUpdateState((prev) => ({
        ...prev,
        lastCheckedMs: nowMs,
        availableRelease: null,
      }));
      if (manual) {
        b.showStatus("You're on the latest version of Breeze");
      }
    } else {
      setUpdateCheckStatus('unavailable');
      persistUpdateState((prev) => ({
        ...prev,
        lastCheckedMs: nowMs,
      }));
      if (manual) {
        b.showStatus('Could not reach update server right now');
      }
    }
  };

  useEffect(() => {
    if (autoCheckRanRef.current || !updateState.autoCheck) return;
    autoCheckRanRef.current = true;
    const id = window.setTimeout(() => {
      void runUpdateCheck(false);
    }, 1200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically show the update window on the home page when a new un-dismissed release is found
  useEffect(() => {
    const rel = updateState.availableRelease;
    if (
      rel &&
      rel.version !== updateState.dismissedVersion &&
      b.route === BrowserRoute.BROWSER &&
      b.activeTab.isHome &&
      !activeUpdatePopup
    ) {
      setActiveUpdatePopup(rel);
    }
  }, [updateState.availableRelease, updateState.dismissedVersion, b.route, b.activeTab.isHome, activeUpdatePopup]);

  const openExternalInTab = (url: string, title?: string) => {
    b.loadUrlInActiveTab(url, title);
    b.navigateRoute(BrowserRoute.BROWSER);
  };

  const handleUpdateLater = (release: AppReleaseInfo) => {
    setActiveUpdatePopup(null);
    if (!release.isPreview) {
      persistUpdateState({ ...updateState, dismissedVersion: release.version });
    }
  };

  const handleUpdateNow = (release: AppReleaseInfo) => {
    setActiveUpdatePopup(null);
    if (release.isPreview) {
      b.navigateRoute(BrowserRoute.SETTINGS_UPDATES);
      return;
    }
    openExternalInTab(release.downloadUrl || SUPPORT_LINKS.githubUrl, `Breeze v${release.version}`);
  };

  useEffect(() => {
    const onResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight && window.innerWidth >= 700);
      setIsWideViewport(window.innerWidth >= 840);
      setIsDesktopWidth(window.innerWidth >= 960);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Theme application (live-tracks OS color scheme when set to System)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true
  );
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const darkTheme = useMemo(() => {
    if (b.settings.themeMode === ThemeMode.DARK) return true;
    if (b.settings.themeMode === ThemeMode.LIGHT) return false;
    return systemDark;
  }, [b.settings.themeMode, systemDark]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', darkTheme ? 'dark' : 'light');
    root.setAttribute('data-palette', b.settings.colorPalette || 'lavender');
    root.setAttribute('data-dynamic', b.settings.dynamicColorEnabled ? 'on' : 'off');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', darkTheme ? '#0f0f14' : '#f1f3fa');
  }, [darkTheme, b.settings.colorPalette, b.settings.dynamicColorEnabled]);

  // Font family application
  useEffect(() => {
    const ff = b.settings.fontFamily;
    const css =
      ff === 'Serif'
        ? 'Georgia, serif'
        : ff === 'Monospace'
          ? 'ui-monospace, SFMono-Regular, monospace'
          : ff === 'Sans-serif'
            ? 'Arial, Helvetica, sans-serif'
            : 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    document.documentElement.style.setProperty('--vish-font', css);
  }, [b.settings.fontFamily]);

  // Global keyboard shortcuts
  useEffect(() => {
    if (!b.settings.keyboardShortcutsEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const match = b.keyboardShortcuts.find(
        (k) =>
          k.key.toLowerCase() === e.key.toLowerCase() &&
          k.ctrl === (e.ctrlKey || e.metaKey) &&
          k.alt === e.altKey &&
          k.shift === e.shiftKey
      );
      if (!match) return;
      e.preventDefault();
      switch (match.actionId) {
        case 'new_tab':
          b.createNewTab(false);
          break;
        case 'close_tab':
          b.closeTab(b.activeTab.id);
          break;
        case 'reload':
          b.reloadActiveTab();
          break;
        case 'omnibox':
          b.openOmnibox();
          break;
        case 'find':
          if (!b.activeTab.isHome) b.setIsFindInPageOpen(true);
          break;
        case 'back':
          b.goBackInActiveTab();
          break;
        case 'forward':
          b.goForwardInActiveTab();
          break;
        case 'home':
          b.openHomeInActiveTab();
          break;
        case 'history':
          b.navigateRoute(BrowserRoute.LIBRARY_HISTORY);
          break;
        case 'bookmarks':
          b.navigateRoute(BrowserRoute.LIBRARY_BOOKMARKS);
          break;
        case 'downloads':
          b.navigateRoute(BrowserRoute.DOWNLOADS);
          break;
        case 'settings':
          b.navigateRoute(BrowserRoute.SETTINGS_HOME);
          break;
        case 'tab_switcher':
          b.setIsTabSwitcherOpen(true);
          break;
        case 'desktop_site':
          b.toggleDesktopForActiveTab();
          break;
        case 'night_mode':
          b.setThemeMode(darkTheme ? ThemeMode.LIGHT : ThemeMode.DARK);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [b, darkTheme]);

  const activeHost = b.activeTab.url ? extractHost(b.activeTab.url) ?? '' : '';
  const siteAdBlockEnabled = activeHost
    ? b.isAdBlockEnabledForHost(activeHost)
    : b.settings.adBlockEnabled;
  const activeIsSrp =
    !b.activeTab.isHome &&
    b.settings.searchToolbarEnabled &&
    Boolean(b.extractSearchQueryFromUrl(b.activeTab.url));

  const savedPageMatch = b.activeTab.savedPageId
    ? b.savedPages.find((p) => p.id === b.activeTab.savedPageId)
    : undefined;

  const grabberMediaCount = useMemo(
    () =>
      countGrabberMedia(b.activeTab.url, savedPageMatch?.contentHtml, {
        disableAudio: b.settings.grabberDisableAudio,
      }),
    [b.activeTab.url, savedPageMatch?.contentHtml, b.settings.grabberDisableAudio]
  );

  const activeSearchQuery = b.activeTab.isHome ? null : b.extractSearchQueryFromUrl(b.activeTab.url);
  const pickerHost = b.activeTab.isHome
    ? 'breeze://home'
    : activeSearchQuery
      ? 'breeze://search'
      : savedPageMatch
        ? extractHost(savedPageMatch.url) || 'saved'
        : activeHost || '*';
  const isExternalIframe =
    !b.activeTab.isHome && !savedPageMatch && !b.activeTab.readerMode && !activeSearchQuery;

  const scopedBlockedCss = useMemo(() => {
    if (!b.settings.adBlockEnabled || b.blockedElements.length === 0) return '';
    const hostLower = pickerHost.toLowerCase();
    const selectors: string[] = [];
    for (const rule of b.blockedElements) {
      const rHost = rule.host.toLowerCase();
      if (rHost !== '*' && rHost !== hostLower) continue;
      const sel = rule.cssSelector.trim();
      if (!sel) continue;
      try {
        document.querySelector(sel);
        selectors.push(`[data-breeze-viewport="true"] ${sel}`);
      } catch {
        // skip invalid selector
      }
    }
    return selectors.length > 0 ? `${selectors.join(', ')} { display: none !important; }` : '';
  }, [b.settings.adBlockEnabled, b.blockedElements, pickerHost]);

  useEffect(() => {
    if (b.route !== BrowserRoute.BROWSER && isElementPickerOpen) {
      setIsElementPickerOpen(false);
    }
  }, [b.route, isElementPickerOpen]);

  // Intercept fullscreen on same-origin <video> elements (e.g. saved pages) to launch Breeze's minimal video player
  useEffect(() => {
    const iframe = savedIframeRef.current;
    if (!iframe) return;
    let attachedDoc: Document | null = null;

    const handleDocFullscreen = () => {
      if (!attachedDoc) return;
      const fsEl = attachedDoc.fullscreenElement;
      if (fsEl && fsEl.tagName === 'VIDEO') {
        const video = fsEl as HTMLVideoElement;
        const src = video.currentSrc || video.src;
        if (src) {
          const time = Number.isFinite(video.currentTime) ? video.currentTime : 0;
          video.pause();
          attachedDoc.exitFullscreen?.().catch(() => {});
          setInterceptedVideo({
            src,
            title: b.activeTab.title || 'Video',
            time,
          });
        }
      }
    };

    const bind = () => {
      try {
        const doc = iframe.contentDocument;
        if (!doc) return;
        attachedDoc = doc;
        doc.addEventListener('fullscreenchange', handleDocFullscreen);
      } catch {
        // Cross-origin frame cannot be intercepted due to browser same-origin policy
      }
    };

    bind();
    iframe.addEventListener('load', bind);
    return () => {
      iframe.removeEventListener('load', bind);
      try {
        attachedDoc?.removeEventListener('fullscreenchange', handleDocFullscreen);
      } catch {
        // Ignore detached frame
      }
    };
  }, [b.activeTab.id, b.activeTab.title, b.activeTab.url]);

  const menuActions: MenuGridAction[] = useMemo(() => {
    const build = (id: string): MenuGridAction => {
      const common = { id, icon: mainMenuItemIcon(id), label: mainMenuItemLabel(id) };
      switch (id) {
        case 'night_mode':
          return {
            ...common,
            icon: darkTheme ? 'DAY' : 'NIGHT',
            label: darkTheme ? 'Day mode' : 'Night mode',
            active: darkTheme,
            onClick: () => {
              b.setThemeMode(darkTheme ? ThemeMode.LIGHT : ThemeMode.DARK);
              b.setIsOverflowMenuOpen(false);
            },
          };
        case 'bookmarks':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.LIBRARY_BOOKMARKS) };
        case 'history':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.LIBRARY_HISTORY) };
        case 'downloads':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.DOWNLOADS) };
        case 'incognito':
          return {
            ...common,
            active: b.activeTab.isIncognito,
            onClick: () => {
              b.createNewTab(!b.activeTab.isIncognito);
              b.setIsOverflowMenuOpen(false);
            },
          };
        case 'share':
          return {
            ...common,
            onClick: () => {
              if (b.activeTab.url) {
                navigator.clipboard?.writeText(b.activeTab.url).catch(() => {});
                b.showStatus('URL copied to clipboard');
              } else {
                b.showStatus('Open a webpage to share');
              }
              b.setIsOverflowMenuOpen(false);
            },
          };
        case 'add_bookmark':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              b.setIsAddBookmarkOpen(true);
            },
          };
        case 'desktop_site':
          return {
            ...common,
            active: b.activeTab.isDesktopMode,
            onClick: () => b.toggleDesktopForActiveTab(),
          };
        case 'tools':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              b.setIsToolsSheetOpen(true);
            },
          };
        case 'settings':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.SETTINGS_HOME) };
        case 'find':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              if (!b.activeTab.isHome) b.setIsFindInPageOpen(true);
              else b.showStatus('Open a webpage to use Find in page');
            },
          };
        case 'save_page':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              b.saveCurrentPage();
            },
          };
        case 'saved_pages':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.LIBRARY_SAVED) };
        case 'show_images':
          return {
            ...common,
            active: !b.settings.blockImages,
            onClick: () => {
              b.updateSettings((s) => ({ ...s, blockImages: !s.blockImages }));
              b.setIsOverflowMenuOpen(false);
            },
          };
        case 'user_agent':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.SETTINGS_USER_AGENT) };
        case 'orientation':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.SETTINGS_TOOLBARS) };
        case 'ad_blocking':
          return {
            ...common,
            active: b.settings.adBlockEnabled,
            onClick: () => {
              const next = !b.settings.adBlockEnabled;
              b.updateSettings((s) => ({ ...s, adBlockEnabled: next }));
              b.showStatus(next ? 'Ad blocking enabled' : 'Ad blocking disabled');
              b.setIsOverflowMenuOpen(false);
            },
            onLongPress: () => {
              b.setIsOverflowMenuOpen(false);
              b.navigateRoute(BrowserRoute.SETTINGS_ADBLOCK);
            },
          };
        case 'block_elements':
          return {
            ...common,
            active: isElementPickerOpen,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              setIsElementPickerOpen(true);
            },
          };
        case 'text_size':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.SETTINGS_CUSTOMIZATION) };
        case 'clear_data':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              setShowClearDataModal(true);
            },
            onLongPress: () => {
              b.setIsOverflowMenuOpen(false);
              b.navigateRoute(BrowserRoute.SETTINGS_PRIVACY);
            },
          };
        case 'translate':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              setShowTranslateModal(true);
            },
          };
        case 'video_player':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              setIsVideoPlayerOpen(true);
            },
          };
        case 'customize_menu':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.SETTINGS_CUSTOMIZE_MENU) };
        case 'reload':
          return {
            ...common,
            onClick: () => {
              b.reloadActiveTab();
              b.setIsOverflowMenuOpen(false);
            },
          };
        case 'scripts':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.SETTINGS_SCRIPTS) };
        case 'reader_mode':
          return {
            ...common,
            active: Boolean(b.activeTab.readerMode),
            onClick: () => b.toggleReaderMode(),
          };
        case 'close_tab':
          return {
            ...common,
            onClick: () => {
              b.closeTab(b.activeTab.id);
              b.setIsOverflowMenuOpen(false);
            },
          };
        case 'site_config':
          return { ...common, onClick: () => b.navigateRoute(BrowserRoute.SETTINGS_SITE_CONFIG) };
        case 'view_source':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              if (b.activeTab.url) b.showStatus(`Source: ${b.activeTab.url}`);
            },
          };
        case 'print_pdf':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              window.print();
            },
          };
        case 'add_favorite':
          return {
            ...common,
            onClick: () => {
              b.setIsOverflowMenuOpen(false);
              b.setIsAddBookmarkOpen(true);
            },
          };
        default:
          return { ...common, onClick: () => b.setIsOverflowMenuOpen(false) };
      }
    };
    return b.settings.mainMenuOrder.map(build);
  }, [b, darkTheme, isElementPickerOpen]);

  const menuPages = useMemo(() => {
    const pages: MenuGridAction[][] = [];
    for (let i = 0; i < menuActions.length; i += 10) {
      pages.push(menuActions.slice(i, i + 10));
    }
    return pages.length > 0 ? pages : [[]];
  }, [menuActions]);

  const renderSettingsDetail = (route: BrowserRoute): React.ReactNode => {
    const backToHome = () => b.navigateRoute(BrowserRoute.SETTINGS_HOME);
    switch (route) {
      case BrowserRoute.SETTINGS_GENERAL:
        return (
          <SettingsGeneralScreen
            settings={b.settings}
            onUpdate={b.updateSettings}
            onNavigate={b.navigateRoute}
            onShowStatus={b.showStatus}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_SEARCH:
        return (
          <SettingsSearchScreen
            settings={b.settings}
            customEngines={b.customEngines}
            onAddCustomEngine={b.addCustomEngine}
            onUpdateCustomEngine={b.updateCustomEngine}
            onDeleteCustomEngine={b.deleteCustomEngine}
            onUpdate={b.updateSettings}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_CUSTOMIZATION:
        return (
          <SettingsCustomizationHubScreen
            settings={b.settings}
            onUpdate={b.updateSettings}
            onNavigate={b.navigateRoute}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_ADBLOCK:
        return (
          <SettingsAdBlockScreen
            settings={b.settings}
            blockedCount={b.adBlockTotalCount}
            blockedBytesSaved={b.adBlockBytesSaved}
            subscriptions={b.subscriptions}
            blockedElements={b.blockedElements}
            onToggleSub={b.toggleSubscription}
            onAddSub={b.addSubscription}
            onRefreshSub={b.refreshSubscription}
            onRemoveSub={b.removeSubscription}
            onRemoveBlockedElement={b.removeBlockedElement}
            onAddBlockedElement={b.addBlockedElement}
            onOpenBlockElements={() => {
              b.navigateRoute(BrowserRoute.BROWSER);
              setIsElementPickerOpen(true);
            }}
            onUpdate={b.updateSettings}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_DOWNLOADS:
        return (
          <SettingsDownloadsScreen
            settings={b.settings}
            focusGrabberSeq={downloadsSettingsOriginRef.current === 'grabber' ? focusGrabberSettingsSeq : 0}
            onUpdate={b.updateSettings}
            onBack={() => {
              if (downloadsSettingsOriginRef.current === 'downloads') {
                b.navigateRoute(BrowserRoute.DOWNLOADS);
              } else if (downloadsSettingsOriginRef.current === 'grabber') {
                b.navigateRoute(BrowserRoute.BROWSER);
                b.setIsGrabberOpen(true);
              } else {
                backToHome();
              }
            }}
          />
        );
      case BrowserRoute.SETTINGS_PRIVACY:
        return (
          <SettingsPrivacyScreen
            settings={b.settings}
            siteCount={b.siteConfigs.length}
            credentialCount={b.savedCredentials.length}
            onClearData={b.clearData}
            onOpenClearData={() => setShowClearDataModal(true)}
            onNavigate={b.navigateRoute}
            onUpdate={b.updateSettings}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_BACKUP:
        return (
          <SettingsBackupScreen
            onBuildBackup={b.buildBackupJson}
            onImportBackup={b.importBackupJson}
            onShowStatus={b.showStatus}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_DATA_SAVER:
        return (
          <SettingsDataSaverScreen
            settings={b.settings}
            onUpdate={b.updateSettings}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_GESTURES:
        return (
          <SettingsGesturesScreen
            settings={b.settings}
            mappings={b.toolbarGestures}
            shortcutCount={b.keyboardShortcuts.length}
            onUpdate={b.updateSettings}
            onUpdateMapping={b.updateToolbarGesture}
            onResetMappings={b.resetToolbarGestures}
            onOpenShortcuts={() => b.navigateRoute(BrowserRoute.SETTINGS_KEYBOARD_SHORTCUTS)}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_ADVANCED:
        return (
          <SettingsAdvancedScreen
            settings={b.settings}
            onUpdate={b.updateSettings}
            onNavigate={b.navigateRoute}
            onBack={backToHome}
          />
        );
      case BrowserRoute.SETTINGS_ABOUT:
        return (
          <SettingsAboutScreen
            availableRelease={updateState.availableRelease}
            lastCheckedMs={updateState.lastCheckedMs}
            onOpenUpdates={() => b.navigateRoute(BrowserRoute.SETTINGS_UPDATES)}
            onOpenUrl={openExternalInTab}
            onShowStatus={b.showStatus}
            onBack={backToHome}
          />
        );
      default:
        return null;
    }
  };

  // Non-browser full-screen routes
  if (
    b.route === BrowserRoute.LIBRARY_BOOKMARKS ||
    b.route === BrowserRoute.LIBRARY_HISTORY ||
    b.route === BrowserRoute.LIBRARY_SAVED
  ) {
    const initialTab =
      b.route === BrowserRoute.LIBRARY_HISTORY
        ? 1
        : b.route === BrowserRoute.LIBRARY_SAVED
          ? 2
          : 0;
    return (
      <LibraryScreen
        initialTab={initialTab}
        bookmarks={b.bookmarks}
        history={b.history}
        savedPages={b.savedPages}
        onOpenUrl={(url, title, savedId) => b.loadUrlInActiveTab(url, title, savedId)}
        onDeleteBookmark={b.deleteBookmark}
        onDeleteHistory={b.deleteHistory}
        onClearHistory={b.clearHistory}
        onDeleteSavedPage={b.deleteSavedPage}
        onBack={() => b.navigateRoute(BrowserRoute.BROWSER)}
      />
    );
  }

  if (b.route === BrowserRoute.DOWNLOADS) {
    return (
      <>
        <DownloadsManagerScreen
          downloads={b.downloads}
          settings={b.settings}
          onUpdateSettings={b.updateSettings}
          onOpenNewDialog={() =>
            b.setPendingDownload({
              url: 'https://',
              suggestedName: '',
              mimeType: 'application/octet-stream',
              destinationSubdir: b.settings.defaultDownloadPath,
            })
          }
          onPauseDownload={b.pauseDownload}
          onResumeDownload={b.resumeDownload}
          onPauseAll={b.pauseAllDownloads}
          onResumeAll={b.resumeAllDownloads}
          onUpdateUrl={b.updateDownloadUrl}
          onRename={b.renameDownload}
          onRedownload={b.redownloadEntry}
          onReplaceFlag={b.replaceDownloadFlag}
          onUpdateScheduleTime={b.updateDownloadScheduleTime}
          onOpenInBrowser={(url) => {
            b.loadUrlInActiveTab(url);
            b.navigateRoute(BrowserRoute.BROWSER);
          }}
          onCopyLink={(url) => {
            navigator.clipboard?.writeText(url).catch(() => {});
            b.showStatus('Link copied');
          }}
          onDeleteDownloads={b.deleteDownloads}
          onOpenSettings={() => {
            downloadsSettingsOriginRef.current = 'downloads';
            b.navigateRoute(BrowserRoute.SETTINGS_DOWNLOADS);
          }}
          onBack={() => b.navigateRoute(BrowserRoute.BROWSER)}
          requestedTab={downloadsTabRequest}
        />
        {b.pendingDownload && (
          <NewDownloadPopup
            pending={b.pendingDownload}
            settings={b.settings}
            onStartNow={(u, n, m, opts) => {
              b.startNewDownload(u, n, m, 0, '', opts);
              setDownloadsTabRequest((r) => ({ tab: 0, seq: (r?.seq ?? 0) + 1 }));
            }}
            onAddPaused={(u, n, m, opts) => {
              b.startNewDownload(u, n, m, 0, '', { ...opts, startPaused: true });
              setDownloadsTabRequest((r) => ({ tab: 0, seq: (r?.seq ?? 0) + 1 }));
            }}
            onSchedule={(u, n, m, ms, lbl, opts) => {
              b.startNewDownload(u, n, m, ms, lbl, opts);
              setDownloadsTabRequest((r) => ({ tab: 1, seq: (r?.seq ?? 0) + 1 }));
            }}
            onOpenInBrowser={(url) => {
              b.loadUrlInActiveTab(url);
              b.navigateRoute(BrowserRoute.BROWSER);
            }}
            onShowStatus={b.showStatus}
            onDismiss={() => b.setPendingDownload(null)}
          />
        )}
      </>
    );
  }

  const ROOT_SETTINGS_ROUTES = new Set<BrowserRoute>([
    BrowserRoute.SETTINGS_GENERAL,
    BrowserRoute.SETTINGS_SEARCH,
    BrowserRoute.SETTINGS_CUSTOMIZATION,
    BrowserRoute.SETTINGS_ADBLOCK,
    BrowserRoute.SETTINGS_DOWNLOADS,
    BrowserRoute.SETTINGS_PRIVACY,
    BrowserRoute.SETTINGS_BACKUP,
    BrowserRoute.SETTINGS_DATA_SAVER,
    BrowserRoute.SETTINGS_GESTURES,
    BrowserRoute.SETTINGS_ADVANCED,
    BrowserRoute.SETTINGS_ABOUT,
  ]);

  const getSettingsParentCategory = (route: BrowserRoute): BrowserRoute => {
    switch (route) {
      case BrowserRoute.SETTINGS_NIGHT_MODE:
      case BrowserRoute.SETTINGS_USER_AGENT:
        return BrowserRoute.SETTINGS_GENERAL;
      case BrowserRoute.SETTINGS_TOOLBARS:
      case BrowserRoute.SETTINGS_TABS:
      case BrowserRoute.SETTINGS_HOMEPAGE:
      case BrowserRoute.SETTINGS_CUSTOMIZE_MENU:
      case BrowserRoute.SETTINGS_CONTEXT_MENU:
      case BrowserRoute.SETTINGS_READER_MODE:
        return BrowserRoute.SETTINGS_CUSTOMIZATION;
      case BrowserRoute.SETTINGS_KEYBOARD_SHORTCUTS:
        return BrowserRoute.SETTINGS_GESTURES;
      case BrowserRoute.SETTINGS_SITE_CONFIG:
      case BrowserRoute.SETTINGS_PASSWORDS:
        return BrowserRoute.SETTINGS_PRIVACY;
      case BrowserRoute.SETTINGS_SCRIPTS:
        return BrowserRoute.SETTINGS_ADVANCED;
      case BrowserRoute.SETTINGS_UPDATES:
        return BrowserRoute.SETTINGS_ABOUT;
      case BrowserRoute.SETTINGS_HOME:
        return BrowserRoute.SETTINGS_GENERAL;
      default:
        return route;
    }
  };

  const renderNestedSettingsPage = (route: BrowserRoute): React.ReactNode => {
    switch (route) {
      case BrowserRoute.SETTINGS_NIGHT_MODE:
        return (
          <SettingsNightModeScreen
            settings={b.settings}
            onSetThemeMode={b.setThemeMode}
            onUpdate={b.updateSettings}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_GENERAL)}
          />
        );
      case BrowserRoute.SETTINGS_USER_AGENT:
        return (
          <SettingsUserAgentScreen
            settings={b.settings}
            onUpdate={b.updateSettings}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_GENERAL)}
          />
        );
      case BrowserRoute.SETTINGS_TOOLBARS:
        return (
          <SettingsToolbarsScreen
            settings={b.settings}
            onUpdate={b.updateSettings}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_CUSTOMIZATION)}
          />
        );
      case BrowserRoute.SETTINGS_TABS:
        return (
          <SettingsTabsScreen
            settings={b.settings}
            archivedTabsCount={b.archivedTabs.length}
            archivedGroupsCount={b.archivedTabGroups.length}
            groupsCount={b.tabGroups.length}
            onUpdate={b.updateSettings}
            onClearArchive={() => {
              b.clearAllTabArchive();
              b.showStatus('Tab archive cleared');
            }}
            onBack={() => {
              if (tabSettingsOriginRef.current === 'tab_manager') {
                tabSettingsOriginRef.current = 'customization';
                b.navigateRoute(BrowserRoute.BROWSER);
                b.setIsTabSwitcherOpen(true);
              } else {
                b.navigateRoute(BrowserRoute.SETTINGS_CUSTOMIZATION);
              }
            }}
          />
        );
      case BrowserRoute.SETTINGS_HOMEPAGE:
        return (
          <SettingsHomepageScreen
            settings={b.settings}
            bgImage={b.homeBgImage}
            recentHistory={b.history}
            onSetWallpaper={b.setWallpaper}
            onUpdate={b.updateSettings}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_CUSTOMIZATION)}
          />
        );
      case BrowserRoute.SETTINGS_CUSTOMIZE_MENU:
        return (
          <CustomizeMainMenuScreen
            activeOrder={b.settings.mainMenuOrder}
            onSaveOrder={(order) => b.updateSettings((s) => ({ ...s, mainMenuOrder: order }))}
            onResetOrder={b.resetMainMenuOrder}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_CUSTOMIZATION)}
          />
        );
      case BrowserRoute.SETTINGS_CONTEXT_MENU:
        return (
          <SettingsContextMenuScreen
            order={b.settings.contextMenuOrder}
            onSaveOrder={(order) => b.updateSettings((s) => ({ ...s, contextMenuOrder: order }))}
            onResetOrder={b.resetContextMenuOrder}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_CUSTOMIZATION)}
          />
        );
      case BrowserRoute.SETTINGS_READER_MODE:
        return (
          <SettingsReaderModeScreen
            settings={b.settings}
            onUpdate={b.updateSettings}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_CUSTOMIZATION)}
          />
        );
      case BrowserRoute.SETTINGS_KEYBOARD_SHORTCUTS:
        return (
          <SettingsKeyboardShortcutsScreen
            shortcuts={b.keyboardShortcuts}
            onSetShortcut={b.setKeyboardShortcut}
            onRemoveShortcut={b.removeKeyboardShortcut}
            onResetShortcuts={b.resetKeyboardShortcuts}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_GESTURES)}
          />
        );
      case BrowserRoute.SETTINGS_SITE_CONFIG:
        return (
          <SettingsSiteConfigScreen
            settings={b.settings}
            configs={b.siteConfigs}
            exceptions={b.siteExceptions}
            onUpdateSettings={b.updateSettings}
            onSaveConfig={b.saveSiteConfig}
            onDeleteConfig={b.deleteSiteConfig}
            onSaveException={b.saveSiteException}
            onDeleteException={b.deleteSiteException}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_PRIVACY)}
          />
        );
      case BrowserRoute.SETTINGS_PASSWORDS:
        return (
          <SettingsPasswordsScreen
            settings={b.settings}
            credentials={b.savedCredentials}
            onUpdateSettings={b.updateSettings}
            onAdd={b.addCredential}
            onUpdate={b.updateCredential}
            onDelete={b.deleteCredential}
            onImportCsv={b.importPasswordsCsv}
            onExportCsv={b.exportPasswordsCsv}
            onAddNeverSaveHost={b.addNeverSaveHost}
            onRemoveNeverSaveHost={b.removeNeverSaveHost}
            onShowStatus={b.showStatus}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_PRIVACY)}
          />
        );
      case BrowserRoute.SETTINGS_SCRIPTS:
        return (
          <SettingsScriptsScreen
            scripts={b.scripts}
            onAddScript={b.addScript}
            onToggleScript={b.toggleScript}
            onDeleteScript={b.deleteScript}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_ADVANCED)}
          />
        );
      case BrowserRoute.SETTINGS_UPDATES:
        return (
          <SettingsUpdatesScreen
            autoCheck={updateState.autoCheck}
            checking={checkingUpdate}
            checkStatus={updateCheckStatus}
            lastCheckedMs={updateState.lastCheckedMs}
            availableRelease={updateState.availableRelease}
            onToggleAutoCheck={(next) => persistUpdateState({ ...updateState, autoCheck: next })}
            onCheckNow={() => void runUpdateCheck(true)}
            onPreviewHomePopup={() => {
              b.navigateRoute(BrowserRoute.BROWSER);
              if (!b.activeTab.isHome) {
                b.openHomeInActiveTab();
              }
              setActiveUpdatePopup(PREVIEW_RELEASE);
            }}
            onOpenReleasePopup={(release) => {
              b.navigateRoute(BrowserRoute.BROWSER);
              if (!b.activeTab.isHome) {
                b.openHomeInActiveTab();
              }
              setActiveUpdatePopup(release);
            }}
            onOpenUrl={openExternalInTab}
            onBack={() => b.navigateRoute(BrowserRoute.SETTINGS_ABOUT)}
          />
        );
      default:
        return null;
    }
  };

  const renderAnySettingsPage = (route: BrowserRoute): React.ReactNode =>
    renderSettingsDetail(route) ?? renderNestedSettingsPage(route);

  if (b.route !== BrowserRoute.BROWSER) {
    const isExternalDownloadsEntry =
      b.route === BrowserRoute.SETTINGS_DOWNLOADS && downloadsSettingsOriginRef.current !== 'settings';
    const isExternalTabsEntry =
      b.route === BrowserRoute.SETTINGS_TABS && tabSettingsOriginRef.current === 'tab_manager';

    if (b.route === BrowserRoute.SETTINGS_HOME || (isWideViewport && !isExternalDownloadsEntry && !isExternalTabsEntry)) {
      const activeDetail =
        b.route === BrowserRoute.SETTINGS_HOME ? BrowserRoute.SETTINGS_GENERAL : b.route;
      const isRoot =
        b.route === BrowserRoute.SETTINGS_HOME || ROOT_SETTINGS_ROUTES.has(activeDetail);
      return (
        <>
          <SettingsHomeScreen
            activeRoute={activeDetail}
            activeCategory={getSettingsParentCategory(activeDetail)}
            isRootCategory={isRoot}
            onBack={() => b.navigateRoute(BrowserRoute.BROWSER)}
            onNavigate={(route) => {
              if (route === BrowserRoute.SETTINGS_DOWNLOADS) {
                downloadsSettingsOriginRef.current = 'settings';
              }
              b.navigateRoute(route);
            }}
            renderDetail={renderAnySettingsPage}
          />
          {showClearDataModal && (
            <ClearDataDialog
              onConfirm={b.clearDataGranular}
              onDismiss={() => setShowClearDataModal(false)}
            />
          )}
        </>
      );
    }

    const rendered = renderAnySettingsPage(b.route);
    if (rendered) {
      return (
        <>
          {rendered}
          {showClearDataModal && (
            <ClearDataDialog
              onConfirm={b.clearDataGranular}
              onDismiss={() => setShowClearDataModal(false)}
            />
          )}
        </>
      );
    }
  }

  const handlePrevTab = () => {
    if (b.tabs.length <= 1) return;
    setTabAnimClass('vish-tab-prev');
    const rawIdx = b.tabs.findIndex((t) => t.id === b.activeTabId);
    const idx = rawIdx < 0 ? 0 : rawIdx;
    const prev = b.tabs[(idx - 1 + b.tabs.length) % b.tabs.length];
    b.selectPrevTab();
    b.showStatus(`Tab ${((idx - 1 + b.tabs.length) % b.tabs.length) + 1}/${b.tabs.length} · ${prev.title}`);
  };

  const handleNextTab = () => {
    if (b.tabs.length <= 1) return;
    setTabAnimClass('vish-tab-next');
    const rawIdx = b.tabs.findIndex((t) => t.id === b.activeTabId);
    const idx = rawIdx < 0 ? 0 : rawIdx;
    const next = b.tabs[(idx + 1) % b.tabs.length];
    b.selectNextTab();
    b.showStatus(`Tab ${((idx + 1) % b.tabs.length) + 1}/${b.tabs.length} · ${next.title}`);
  };

  const handleGestureAction = (actionId: string) => {
    switch (actionId) {
      case 'prev_tab':
        handlePrevTab();
        break;
      case 'next_tab':
        handleNextTab();
        break;
      case 'tab_switcher':
        b.setIsTabSwitcherOpen(true);
        break;
      case 'new_tab':
        setTabAnimClass('vish-tab-next');
        b.createNewTab(false);
        break;
      case 'close_tab':
        b.closeTab(b.activeTab.id);
        break;
      case 'reload':
        b.reloadActiveTab();
        break;
      case 'history':
        b.navigateRoute(BrowserRoute.LIBRARY_HISTORY);
        break;
      case 'bookmarks':
        b.navigateRoute(BrowserRoute.LIBRARY_BOOKMARKS);
        break;
      case 'downloads':
        b.navigateRoute(BrowserRoute.DOWNLOADS);
        break;
      case 'settings':
        b.navigateRoute(BrowserRoute.SETTINGS_HOME);
        break;
      case 'find':
        if (!b.activeTab.isHome) b.setIsFindInPageOpen(true);
        break;
      case 'home':
        b.openHomeInActiveTab();
        break;
      case 'omnibox':
        b.openOmnibox();
        break;
    }
  };

  const findToolbarGesture = (id: string) => b.toolbarGestures.find((m) => m.buttonId === id);

  // Search core props shared by all 4 toolbar modes
  const searchCoreProps = {
    tab: b.activeTab,
    tabCount: b.tabs.length,
    urlFieldContent: b.settings.urlFieldContent,
    searchEngine: b.settings.searchEngine,
    swipeEnabled: b.settings.backForwardGestureEnabled,
    siteAdBlockEnabled,
    onSelectSearchEngine: b.switchSearchEngineAndRequery,
    onOmniboxClick: b.openOmnibox,
    onActionClick: () => {
      if (b.activeTab.isHome) b.showStatus('QR scanner available on mobile devices');
      else b.reloadActiveTab();
    },
    onGrabberClick: () => b.setIsGrabberOpen(true),
    onSwipeBack: b.goBackInActiveTab,
    onSwipeForward: b.goForwardInActiveTab,
    onSwipePrevTab: handlePrevTab,
    onSwipeNextTab: handleNextTab,
    onOpenSiteConfig: () => b.navigateRoute(BrowserRoute.SETTINGS_SITE_CONFIG),
    onOpenCookies: () => setShowCookiesDialog(true),
    onOpenCertificate: () => setShowCertDialog(true),
    onToggleSiteAdBlock: (enabled: boolean) => {
      if (activeHost) b.setAdBlockForHost(activeHost, enabled);
      else b.updateSettings((s) => ({ ...s, adBlockEnabled: enabled }));
    },
    grabberCount: grabberMediaCount,
  };

  const mode = b.settings.toolbarUiMode;
  const anchorMenuTop = isLandscape || mode === ToolbarUiMode.TOOLBAR_AT_TOP;
  const activeEngineMeta = getSearchEngineMeta(b.settings.searchEngine);

  const topChrome = (
    <div
      data-breeze-chrome="true"
      style={{
        backgroundColor: 'var(--vish-surface)',
        borderColor: 'var(--breeze-divider)',
      }}
      className={`shrink-0 transition-colors duration-200 ${
        b.activeTab.isIncognito ? 'breeze-incognito-scope border-b' : ''
      }`}
    >
      {(b.settings.enableTabBar || (isDesktopWidth && isLandscape)) && (
        <HorizontalTabStrip
          tabs={b.tabs}
          activeTabId={b.activeTabId}
          onSelect={(id) => {
            const curIdx = b.tabs.findIndex((t) => t.id === b.activeTabId);
            const nextIdx = b.tabs.findIndex((t) => t.id === id);
            setTabAnimClass(nextIdx >= curIdx ? 'vish-tab-next' : 'vish-tab-prev');
            b.setActiveTabId(id);
          }}
          onClose={b.closeTab}
          onNewTab={() => {
            setTabAnimClass('vish-tab-next');
            b.createNewTab(false);
          }}
        />
      )}

      {(isLandscape || isWideViewport) ? (
        <div className="h-[52px] px-2.5 lg:px-4 flex items-center gap-1.5 border-b" style={{ borderColor: 'var(--breeze-divider)' }}>
          <ToolbarIconButton icon="BACK" label="Go back" enabled={b.activeTab.canGoBack} gesture={findToolbarGesture('back')} onGestureAction={handleGestureAction} onClick={b.goBackInActiveTab} />
          <ToolbarIconButton icon="FORWARD" label="Go forward" enabled={b.activeTab.canGoForward} gesture={findToolbarGesture('forward')} onGestureAction={handleGestureAction} onClick={b.goForwardInActiveTab} />
          <ToolbarIconButton icon="RELOAD" label="Reload" onClick={b.reloadActiveTab} />
          <VishTwoStateSearchCore {...searchCoreProps} className="flex-1 max-w-[980px] mx-auto" />
          <ToolbarIconButton icon="HOME" label="Home" gesture={findToolbarGesture('home')} onGestureAction={handleGestureAction} onClick={b.openHomeInActiveTab} />
          <TabCounterButton count={b.tabs.length} isIncognito={b.activeTab.isIncognito} gesture={findToolbarGesture('tabs')} onGestureAction={handleGestureAction} onClick={() => b.setIsTabSwitcherOpen(true)} />
          <ToolbarIconButton icon="MORE_VERT" label="Menu" gesture={findToolbarGesture('menu')} onGestureAction={handleGestureAction} onClick={() => b.setIsOverflowMenuOpen(true)} />
        </div>
      ) : mode === ToolbarUiMode.TOOLBAR_AT_TOP ? (
        <div className="h-[52px] px-2 flex items-center">
          <VishTwoStateSearchCore {...searchCoreProps} className="flex-1" />
          <ToolbarIconButton icon="HOME" label="Home" gesture={findToolbarGesture('home')} onGestureAction={handleGestureAction} onClick={b.openHomeInActiveTab} />
          <TabCounterButton count={b.tabs.length} isIncognito={b.activeTab.isIncognito} gesture={findToolbarGesture('tabs')} onGestureAction={handleGestureAction} onClick={() => b.setIsTabSwitcherOpen(true)} />
          <ToolbarIconButton icon="MORE_VERT" label="Menu" gesture={findToolbarGesture('menu')} onGestureAction={handleGestureAction} onClick={() => b.setIsOverflowMenuOpen(true)} />
        </div>
      ) : mode === ToolbarUiMode.SANDWICH ? (
        <div className="h-[50px] px-2 flex items-center">
          <VishTwoStateSearchCore {...searchCoreProps} className="flex-1" />
        </div>
      ) : null}

      {activeIsSrp && (
        <SearchEngineToolbar
          current={b.settings.searchEngine}
          onSelect={b.switchSearchEngineAndRequery}
        />
      )}

      {b.activeTab.isLoading && (
        <div className="h-[2px] w-full overflow-hidden" style={{ backgroundColor: 'var(--vish-surface-variant)' }}>
          <div className="vish-progress-bar" style={{ backgroundColor: 'var(--vish-primary)' }} />
        </div>
      )}
    </div>
  );

  const bottomChrome = !(isLandscape || isWideViewport) && (
    <div
      data-breeze-chrome="true"
      style={{ backgroundColor: 'var(--vish-surface)' }}
      className={`shrink-0 transition-colors duration-200 ${
        b.activeTab.isIncognito ? 'breeze-incognito-scope' : ''
      }`}
    >
      {mode === ToolbarUiMode.TOOLBAR_AT_BOTTOM && (
        <div
          className="h-[52px] px-2 flex items-center border-t"
          style={{ borderColor: 'var(--breeze-divider)' }}
        >
          <VishTwoStateSearchCore {...searchCoreProps} className="flex-1" />
          <ToolbarIconButton icon="HOME" label="Home" gesture={findToolbarGesture('home')} onGestureAction={handleGestureAction} onClick={b.openHomeInActiveTab} />
          <TabCounterButton count={b.tabs.length} isIncognito={b.activeTab.isIncognito} gesture={findToolbarGesture('tabs')} onGestureAction={handleGestureAction} onClick={() => b.setIsTabSwitcherOpen(true)} />
          <ToolbarIconButton icon="MORE_VERT" label="Menu" gesture={findToolbarGesture('menu')} onGestureAction={handleGestureAction} onClick={() => b.setIsOverflowMenuOpen(true)} />
        </div>
      )}
      {mode === ToolbarUiMode.TWO_ROW_TOOLBAR && (
        <div className="border-t" style={{ borderColor: 'var(--breeze-divider)' }}>
          <div className="h-[48px] px-2 flex items-center">
            <VishTwoStateSearchCore {...searchCoreProps} className="flex-1" />
          </div>
          <BottomNavBar
            tabCount={b.tabs.length}
            canGoBack={b.activeTab.canGoBack}
            canGoForward={b.activeTab.canGoForward}
            isIncognito={b.activeTab.isIncognito}
            showBackForward={false}
            gestureMappings={b.toolbarGestures}
            onGestureAction={handleGestureAction}
            onPrevTab={handlePrevTab}
            onNextTab={handleNextTab}
            onBack={b.goBackInActiveTab}
            onForward={b.goForwardInActiveTab}
            onHome={b.openHomeInActiveTab}
            onTabsClick={() => b.setIsTabSwitcherOpen(true)}
            onMenuClick={() => b.setIsOverflowMenuOpen(true)}
          />
        </div>
      )}
      {mode === ToolbarUiMode.SANDWICH && (
        <BottomNavBar
          tabCount={b.tabs.length}
          canGoBack={b.activeTab.canGoBack}
          canGoForward={b.activeTab.canGoForward}
          isIncognito={b.activeTab.isIncognito}
          showBackForward
          gestureMappings={b.toolbarGestures}
          onGestureAction={handleGestureAction}
          onPrevTab={handlePrevTab}
          onNextTab={handleNextTab}
          onBack={b.goBackInActiveTab}
          onForward={b.goForwardInActiveTab}
          onHome={b.openHomeInActiveTab}
          onTabsClick={() => b.setIsTabSwitcherOpen(true)}
          onMenuClick={() => b.setIsOverflowMenuOpen(true)}
        />
      )}
    </div>
  );

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden select-none"
      style={{ backgroundColor: 'var(--vish-bg)', color: 'var(--vish-on-bg)' }}
    >
      {topChrome}

      {/* Main Viewport */}
      {scopedBlockedCss && <style data-breeze-blocked-rules="true">{scopedBlockedCss}</style>}
      <div
        ref={viewportRef}
        data-breeze-viewport="true"
        className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div key={b.activeTab.id} className={`w-full h-full flex flex-col overflow-hidden ${tabAnimClass}`}>
        {b.activeTab.isHome ? (
          <HomepageCanvas
            customization={b.settings.homepage}
            speedDial={b.settings.speedDial}
            recentHistory={b.history}
            isIncognito={b.activeTab.isIncognito}
            darkTheme={darkTheme}
            searchEngine={b.settings.searchEngine}
            bgImage={b.homeBgImage}
            onSearchClick={b.openOmnibox}
            onSubmitQuery={b.submitInput}
            onTileClick={(tile) => b.loadUrlInActiveTab(tile.url, tile.title)}
            onOpenHistoryUrl={(url, title) => b.loadUrlInActiveTab(url, title)}
            onCycleSearchEngine={() => {
              const curIdx = SEARCH_ENGINES.findIndex((e) => e.wire === b.settings.searchEngine);
              const next = SEARCH_ENGINES[(curIdx + 1) % SEARCH_ENGINES.length];
              b.setSearchEngine(next.wire);
            }}
            onToggleTheme={() => b.setThemeMode(darkTheme ? ThemeMode.LIGHT : ThemeMode.DARK)}
            onOpenDownloads={() => b.navigateRoute(BrowserRoute.DOWNLOADS)}
            onOpenHistory={() => b.navigateRoute(BrowserRoute.LIBRARY_HISTORY)}
            onOpenSettings={() => b.navigateRoute(BrowserRoute.SETTINGS_HOME)}
            onOpenBookmarks={() => b.navigateRoute(BrowserRoute.LIBRARY_BOOKMARKS)}
            onOpenVideoPlayer={() => setIsVideoPlayerOpen(true)}
            onToggleIncognito={() => {
              const goingIncognito = !b.activeTab.isIncognito;
              b.createNewTab(goingIncognito);
              b.showStatus(goingIncognito ? 'Incognito Mode enabled' : 'Incognito Mode disabled');
            }}
            onAddFavorite={(title, url) => {
              b.updateSettings((s) => ({
                ...s,
                speedDial: [
                  ...s.speedDial,
                  { id: `sd_${Date.now()}`, title, url },
                ],
              }));
              b.showStatus(`Added "${title}" to favorites`);
            }}
            onUpdateFavorite={(id, title, url) => {
              b.updateSettings((s) => ({
                ...s,
                speedDial: s.speedDial.map((item) =>
                  item.id === id ? { ...item, title, url } : item
                ),
              }));
              b.showStatus(`Updated "${title}"`);
            }}
            onDeleteFavorite={(id) => {
              b.updateSettings((s) => ({
                ...s,
                speedDial: s.speedDial.filter((item) => item.id !== id),
              }));
              b.showStatus('Shortcut deleted');
            }}
          />
        ) : savedPageMatch ? (
          <iframe
            ref={savedIframeRef}
            title={savedPageMatch.title}
            sandbox="allow-same-origin"
            srcDoc={savedPageMatch.contentHtml}
            className="w-full h-full border-0 bg-white"
          />
        ) : b.activeTab.readerMode ? (
          <div
            className="w-full h-full overflow-y-auto vish-scroll p-6 sm:p-10"
            style={{
              backgroundColor: 'var(--vish-bg)',
              color: 'var(--vish-on-bg)',
              fontSize: `${b.settings.readerModeFontSize}px`,
            }}
          >
            <div className="max-w-2xl mx-auto">
              <div className="text-[12px] mb-2 uppercase tracking-wider" style={{ color: 'var(--vish-primary)' }}>
                Reader Mode
              </div>
              <h1 className="text-[1.6em] font-semibold mb-3">{b.activeTab.title}</h1>
              <p className="opacity-75 mb-6 text-[0.9em] break-all">{b.activeTab.url}</p>
              <a
                href={b.activeTab.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[14px]"
                style={{ backgroundColor: 'var(--vish-surface-variant)', color: 'var(--vish-primary)' }}
              >
                <VishIcon type="EXTERNAL" size={15} />
                Open original page in browser tab
              </a>
            </div>
          </div>
        ) : activeSearchQuery ? (
          <SearchResultsView
            query={activeSearchQuery}
            searchUrl={b.activeTab.url}
            engineId={b.settings.searchEngine}
            engineLabel={activeEngineMeta.label}
            darkTheme={darkTheme}
            onOpenUrl={(url, title) => b.loadUrlInActiveTab(url, title)}
            onEditSearch={b.openOmnibox}
          />
        ) : (
          <div className="relative w-full h-full flex flex-col">
            <div
              className="px-3 py-1.5 flex items-center justify-between gap-2 text-[12px] border-b shrink-0"
              style={{
                backgroundColor: 'var(--vish-surface-variant)',
                borderColor: 'var(--breeze-divider)',
                color: 'var(--vish-on-surface-variant)',
              }}
            >
              <span className="truncate">
                Some sites block embedded frames via security headers.
              </span>
              <a
                href={b.activeTab.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium shrink-0 hover:opacity-80"
                style={{ color: 'var(--vish-primary)' }}
              >
                <VishIcon type="EXTERNAL" size={13} />
                Open in tab
              </a>
            </div>
            <iframe
              key={`${b.activeTab.id}-${b.activeTab.url}`}
              title={b.activeTab.title}
              src={b.activeTab.url}
              sandbox={
                b.settings.javascriptEnabled && !b.settings.dataSaverBlockScripts
                  ? 'allow-scripts allow-same-origin allow-forms allow-popups'
                  : 'allow-same-origin allow-forms'
              }
              className="flex-1 w-full border-0 bg-white"
              style={
                darkTheme && b.settings.forceDarkWeb
                  ? { filter: 'invert(0.92) hue-rotate(180deg)' }
                  : undefined
              }
            />
          </div>
        )}
        </div>

        {/* Undo Close Tab Toast */}
        {b.undoCloseTabTitle && (
          <div
            className="absolute bottom-3 left-1/2 z-40 px-4 py-2 rounded-full border shadow-lg flex items-center gap-3 text-[13px] vish-toast-in"
            style={{
              backgroundColor: 'var(--vish-surface)',
              borderColor: 'var(--vish-outline)',
            }}
          >
            <span className="truncate max-w-[180px]">Closed "{b.undoCloseTabTitle}"</span>
            <button
              type="button"
              onClick={b.undoCloseTab}
              className="font-semibold cursor-pointer"
              style={{ color: 'var(--vish-primary)' }}
            >
              UNDO
            </button>
          </div>
        )}

        {/* Status Toast */}
        {b.statusMessage && (
          <div
            onClick={b.dismissStatus}
            className="absolute bottom-3 left-1/2 z-40 px-4 py-2 rounded-full border shadow-lg text-[13px] cursor-pointer max-w-[90vw] truncate vish-toast-in"
            style={{
              backgroundColor: 'var(--vish-surface)',
              borderColor: 'var(--vish-outline)',
            }}
          >
            {b.statusMessage}
          </div>
        )}
      </div>

      {b.isFindInPageOpen && (
        <FindInPageBar
          query={b.findQuery}
          activeOrdinal={b.findActiveOrdinal}
          totalMatches={b.findTotalMatches}
          onQueryChange={b.setFindQuery}
          onPrev={() => {}}
          onNext={() => {}}
          onClose={() => b.setIsFindInPageOpen(false)}
        />
      )}

      {bottomChrome}

      {/* Overlays & Sheets */}
      {b.isOmniboxOpen && (
        <OmniboxOverlay
          query={b.omniboxQuery}
          searchEngine={b.settings.searchEngine}
          suggestions={b.suggestions}
          onQueryChange={b.setOmniboxQuery}
          onSubmit={b.submitInput}
          onDismiss={() => b.setIsOmniboxOpen(false)}
          onSelectSearchEngine={b.setSearchEngine}
        />
      )}

      {b.isOverflowMenuOpen && (
        <OverflowMenuSheet
          pages={menuPages}
          anchorTop={anchorMenuTop}
          onExit={() => {
            b.setIsOverflowMenuOpen(false);
            if (b.settings.clearOnExitCache || b.settings.clearOnExitCookies) {
              b.clearData(b.settings.clearOnExitCache, false, false, b.settings.clearOnExitCookies);
            }
            b.openHomeInActiveTab();
          }}
          onDismiss={() => b.setIsOverflowMenuOpen(false)}
        />
      )}

      {b.isTabSwitcherOpen && (
        <TabManagerView
          tabs={b.tabs}
          activeTabId={b.activeTabId}
          groups={b.tabGroups}
          archivedTabs={b.archivedTabs}
          archivedGroups={b.archivedTabGroups}
          settings={b.settings}
          isDarkTheme={darkTheme}
          onSelectTab={(id) => {
            const curIdx = b.tabs.findIndex((t) => t.id === b.activeTabId);
            const nextIdx = b.tabs.findIndex((t) => t.id === id);
            setTabAnimClass(nextIdx >= curIdx ? 'vish-tab-next' : 'vish-tab-prev');
            b.setActiveTabId(id);
            b.setIsTabSwitcherOpen(false);
          }}
          onCloseTab={b.closeTab}
          onNewTab={(incognito) => {
            setTabAnimClass('vish-tab-next');
            b.createNewTab(incognito);
          }}
          onToggleViewMode={(next) => b.updateSettings((s) => ({ ...s, tabViewMode: next }))}
          onOpenTabSettings={() => {
            b.setIsTabSwitcherOpen(false);
            tabSettingsOriginRef.current = 'tab_manager';
            b.navigateRoute(BrowserRoute.SETTINGS_TABS);
          }}
          onDismiss={() => {
            if (b.tabs.length === 0) {
              b.createNewTab(false);
              return;
            }
            b.setIsTabSwitcherOpen(false);
          }}
          onTogglePinTab={b.togglePinTab}
          onSetTabsPinned={b.setTabsPinned}
          onCreateGroup={b.createTabGroup}
          onUpdateGroup={b.updateTabGroup}
          onToggleGroupCollapsed={b.toggleTabGroupCollapsed}
          onMoveTabsToGroup={b.moveTabsToGroup}
          onUngroupAll={b.ungroupAllInGroup}
          onReorderTabs={b.reorderTabs}
          onMoveTabIntoGroup={b.moveTabIntoGroup}
          onReorderGroups={b.reorderTabGroups}
          onDeleteTabWithUndo={b.deleteTabWithUndo}
          onDeleteTabsBulkWithUndo={b.deleteTabsBulkWithUndo}
          onArchiveTabsWithUndo={b.archiveTabsWithUndo}
          onCloseAllInMode={b.closeAllTabsInMode}
          onDeleteGroupWithUndo={b.deleteTabGroupWithUndo}
          onArchiveGroupWithUndo={b.archiveTabGroupWithUndo}
          onRestoreArchivedTab={b.restoreArchivedTab}
          onDeleteArchivedTab={b.deleteArchivedTab}
          onRestoreArchivedGroup={b.restoreArchivedTabGroup}
          onDeleteArchivedGroup={b.deleteArchivedTabGroup}
          onClearAllArchive={b.clearAllTabArchive}
        />
      )}

      {b.isToolsSheetOpen && (
        <OverflowMenuSheet
          pages={[
            b.settings.toolsOrder
              .map((id) => menuActions.find((a) => a.id === id))
              .filter((x): x is MenuGridAction => Boolean(x)),
          ]}
          anchorTop={anchorMenuTop}
          onExit={() => b.setIsToolsSheetOpen(false)}
          onDismiss={() => b.setIsToolsSheetOpen(false)}
        />
      )}

      {b.isGrabberOpen && (
        <GrabberDialog
          pageUrl={b.activeTab.url}
          isIncognito={b.activeTab.isIncognito}
          savedPageHtml={savedPageMatch?.contentHtml}
          disableImages={b.settings.grabberDisableImages}
          disableDocuments={b.settings.grabberDisableDocuments}
          disableAudio={b.settings.grabberDisableAudio}
          defaultSort={b.settings.grabberDefaultSort}
          autoScan={b.settings.grabberAutoScan}
          onChangeDefaultSort={(v) =>
            b.updateSettings((s) => ({ ...s, grabberDefaultSort: v }))
          }
          onOpenSettings={() => {
            b.setIsGrabberOpen(false);
            downloadsSettingsOriginRef.current = 'grabber';
            setFocusGrabberSettingsSeq((n) => n + 1);
            b.navigateRoute(BrowserRoute.SETTINGS_DOWNLOADS);
          }}
          onDownloadSelected={(items) => {
            items.forEach((it) => b.startNewDownload(it.url, it.fileName));
          }}
          onShowStatus={b.showStatus}
          onDismiss={() => b.setIsGrabberOpen(false)}
        />
      )}

      {showCookiesDialog && (
        <SiteCookiesDialog
          url={b.activeTab.url}
          isIncognito={b.activeTab.isIncognito}
          onDismiss={() => setShowCookiesDialog(false)}
        />
      )}

      {showCertDialog && (
        <SiteCertificateDialog
          url={b.activeTab.url}
          onDismiss={() => setShowCertDialog(false)}
        />
      )}

      {showClearDataModal && (
        <ClearDataDialog
          onConfirm={b.clearDataGranular}
          onDismiss={() => setShowClearDataModal(false)}
        />
      )}

      {showTranslateModal && (
        <TranslatePageDialog
          pageUrl={b.activeTab.url}
          targetLang={b.settings.translationTargetLang}
          onSelectTargetLang={(lang) =>
            b.updateSettings((s) => ({ ...s, translationTargetLang: lang }))
          }
          onOpenInTab={(translateUrl) => {
            b.loadUrlInActiveTab(translateUrl, `Translate · ${b.activeTab.title}`);
            b.showStatus(`Translating page to ${b.settings.translationTargetLang}`);
          }}
          onShowStatus={b.showStatus}
          onDismiss={() => setShowTranslateModal(false)}
        />
      )}

      {b.isAddBookmarkOpen && (
        <AddBookmarkDialog
          initialTitle={b.activeTab.isHome ? '' : b.activeTab.title}
          initialUrl={b.activeTab.isHome ? '' : b.activeTab.url}
          onSave={b.addBookmark}
          onDismiss={() => b.setIsAddBookmarkOpen(false)}
        />
      )}

      {b.pendingDownload && (
        <NewDownloadPopup
          pending={b.pendingDownload}
          settings={b.settings}
          onStartNow={(u, n, m, opts) => {
            b.startNewDownload(u, n, m, 0, '', opts);
            setDownloadsTabRequest((r) => ({ tab: 0, seq: (r?.seq ?? 0) + 1 }));
          }}
          onAddPaused={(u, n, m, opts) => {
            b.startNewDownload(u, n, m, 0, '', { ...opts, startPaused: true });
            setDownloadsTabRequest((r) => ({ tab: 0, seq: (r?.seq ?? 0) + 1 }));
          }}
          onSchedule={(u, n, m, ms, lbl, opts) => {
            b.startNewDownload(u, n, m, ms, lbl, opts);
            setDownloadsTabRequest((r) => ({ tab: 1, seq: (r?.seq ?? 0) + 1 }));
          }}
          onOpenInBrowser={(url) => {
            b.loadUrlInActiveTab(url);
            b.navigateRoute(BrowserRoute.BROWSER);
          }}
          onShowStatus={b.showStatus}
          onDismiss={() => b.setPendingDownload(null)}
        />
      )}

      {activeUpdatePopup && b.activeTab.isHome && (
        <UpdateAvailableDialog
          release={activeUpdatePopup}
          onUpdateNow={handleUpdateNow}
          onLater={handleUpdateLater}
          onOpenUpdatesPage={() => {
            setActiveUpdatePopup(null);
            b.navigateRoute(BrowserRoute.SETTINGS_UPDATES);
          }}
        />
      )}

      {isElementPickerOpen && (
        <ElementPickerOverlay
          viewportRef={viewportRef}
          savedIframeRef={savedIframeRef}
          isExternalFrame={isExternalIframe}
          host={pickerHost}
          isDarkTheme={darkTheme}
          isIncognito={b.activeTab.isIncognito}
          onAddRule={b.addBlockedElement}
          onRemoveRule={b.removeBlockedElement}
          onClose={() => setIsElementPickerOpen(false)}
        />
      )}

      {isVideoPlayerOpen && (
        <VideoPlayerModal
          isIncognito={b.activeTab.isIncognito}
          gesturesEnabled={b.settings.videoPlayerGesturesEnabled}
          onShowStatus={b.showStatus}
          onOpenInBrowser={(url) => {
            setIsVideoPlayerOpen(false);
            b.loadUrlInActiveTab(url);
          }}
          onDismiss={() => setIsVideoPlayerOpen(false)}
        />
      )}

      {interceptedVideo && (
        <BreezeVideoPlayer
          src={interceptedVideo.src}
          title={interceptedVideo.title}
          initialTime={interceptedVideo.time}
          isIncognito={b.activeTab.isIncognito}
          gesturesEnabled={b.settings.videoPlayerGesturesEnabled}
          onClose={() => setInterceptedVideo(null)}
        />
      )}
    </div>
  );
}

export default App;
