import React, { useEffect, useRef, useState } from 'react';
import { ReferenceSearchBarPreview, SearchEngineToolbar, VishSwitch } from '../components/BrowserChrome';
import { AnalogClockTimeDialog, formatTime12h, ModalDialog, TRANSLATE_LANGUAGES } from '../components/BrowserSheets';
import { BreezeAppIcon, HomepageCanvas } from '../components/HomepageCanvas';
import { VishIcon, VishIconType } from '../components/VishIcon';
import {
  APP_BUILD_CHANNEL,
  APP_PACKAGE_ID,
  APP_VERSION,
  AppReleaseInfo,
  CURRENT_RELEASE,
  formatLastChecked,
  SUPPORT_LINKS,
} from '../state/appUpdates';
import {
  BlockedElementRule,
  BrowserRoute,
  CustomSearchEngine,
  FilterSubscription,
  HistoryEntry,
  UserScriptEntry,
} from '../state/extraDataModels';
import {
  ALL_BREEZE_SHORTCUTS,
  BreezeShortcutId,
  defaultHomepageCustomization,
  DUPLICATE_POLICY_LABELS,
  DuplicatePolicy,
  getSearchEngineMeta,
  getUserAgentMeta,
  ORIENTATION_MODE_LABELS,
  OrientationMode,
  SEARCH_ENGINES,
  StartupBehavior,
  THEME_MODE_LABELS,
  ThemeMode,
  TOOLBAR_UI_MODE_LABELS,
  ToolbarUiMode,
  URL_FIELD_CONTENT_LABELS,
  UrlFieldContent,
  USER_AGENT_PRESETS,
  VishSettingsState,
} from '../state/settingsModels';
import {
  formatBytes,
  SettingsCard,
  SettingsDualPaneContext,
  SettingsIconBadge,
  SettingsRow,
  SettingsScaffold,
  SettingsSection,
  SettingsToggleRow,
} from './SettingsHelpers';

const SETTINGS_CATEGORIES: Array<{ icon: VishIconType; title: string; subtitle: string; route: BrowserRoute }> = [
  { icon: 'SETTINGS', title: 'General', subtitle: 'Theme, language, translate & playback', route: BrowserRoute.SETTINGS_GENERAL },
  { icon: 'SEARCH', title: 'Search settings', subtitle: 'Search engine, homepage & incognito', route: BrowserRoute.SETTINGS_SEARCH },
  { icon: 'PALETTE', title: 'Customization', subtitle: 'Dynamic colour, palettes, font & menus', route: BrowserRoute.SETTINGS_CUSTOMIZATION },
  { icon: 'SHIELD_CHECK', title: 'Ad blocking', subtitle: 'Built-in filters, lists & rules', route: BrowserRoute.SETTINGS_ADBLOCK },
  { icon: 'DOWNLOADS', title: 'Downloads', subtitle: 'Parallel parts, speed limit & schedule', route: BrowserRoute.SETTINGS_DOWNLOADS },
  { icon: 'LOCK', title: 'Privacy / Security', subtitle: 'HTTPS, DNS, app lock & autofill', route: BrowserRoute.SETTINGS_PRIVACY },
  { icon: 'BOOKMARKS', title: 'Backup / Restore', subtitle: 'Export or import portable JSON', route: BrowserRoute.SETTINGS_BACKUP },
  { icon: 'SPEED', title: 'Data saver', subtitle: 'Reduce media, fonts & background data', route: BrowserRoute.SETTINGS_DATA_SAVER },
  { icon: 'TOOLS', title: 'Gestures', subtitle: 'Swipes, toolbar holds & shortcuts', route: BrowserRoute.SETTINGS_GESTURES },
  { icon: 'CODE', title: 'Advanced', subtitle: 'Zoom, debugging, SSL & user scripts', route: BrowserRoute.SETTINGS_ADVANCED },
  { icon: 'INFO', title: 'About', subtitle: 'Updates, support, community & version', route: BrowserRoute.SETTINGS_ABOUT },
];

export const SettingsHomeScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: BrowserRoute) => void;
  renderDetail: (route: BrowserRoute) => React.ReactNode;
  activeRoute?: BrowserRoute;
  activeCategory?: BrowserRoute;
  isRootCategory?: boolean;
}> = ({ onBack, onNavigate, renderDetail, activeRoute, activeCategory, isRootCategory = true }) => {
  const [query, setQuery] = useState('');
  const [localSelected, setLocalSelected] = useState<BrowserRoute>(BrowserRoute.SETTINGS_GENERAL);
  // Official Material 3 Expanded breakpoint (840px) for true side-by-side List-Detail layout
  const [isExpanded, setIsExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 840 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 840px)');
    const sync = () => setIsExpanded(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const detailRoute = activeRoute ?? localSelected;
  const highlightedCategory = activeCategory ?? localSelected;
  const q = query.trim().toLowerCase();
  const filtered = SETTINGS_CATEGORIES.filter(
    (c) => !q || c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q)
  );

  // Desktop / Large Tablet: true Android 17 & Chrome M3 List-Detail two-pane layout
  if (isExpanded) {
    return (
      <div
        className="w-full h-full flex overflow-hidden vish-page-enter"
        style={{ backgroundColor: 'var(--breeze-bg)', color: 'var(--vish-on-bg)' }}
      >
        {/* Left Navigation Rail / Sidebar Pane */}
        <aside
          className="w-[296px] xl:w-[332px] shrink-0 h-full flex flex-col border-r"
          style={{
            backgroundColor: 'var(--vish-surface)',
            borderColor: 'var(--breeze-divider)',
          }}
        >
          {/* Sidebar Header */}
          <div className="h-[68px] px-3.5 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to browser"
              title="Back to browser"
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer vish-icon-btn"
            >
              <VishIcon type="ARROW_LEFT" size={22} />
            </button>
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] truncate">
              Settings
            </h1>
          </div>

          {/* M3 Filled Pill Search Field */}
          <div className="px-3.5 pb-3 shrink-0">
            <div
              className="w-full h-[44px] px-4 rounded-full border flex items-center gap-2.5 transition-colors"
              style={{
                backgroundColor: 'var(--breeze-bg)',
                borderColor: 'var(--breeze-border)',
              }}
            >
              <VishIcon type="SEARCH" size={18} color="var(--vish-on-surface-variant)" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search settings"
                className="flex-1 min-w-0 bg-transparent outline-none text-[14px]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
                >
                  <VishIcon type="CLOSE" size={15} color="var(--vish-on-surface-variant)" />
                </button>
              )}
            </div>
          </div>

          {/* M3 Expressive Pill Navigation Destinations */}
          <nav
            aria-label="Settings categories"
            className="flex-1 min-h-0 overflow-y-auto vish-scroll px-3 pb-6 flex flex-col gap-1"
          >
            {filtered.length === 0 ? (
              <div
                className="px-4 py-8 text-center text-[13.5px]"
                style={{ color: 'var(--vish-on-surface-variant)' }}
              >
                No settings match “{query}”
              </div>
            ) : (
              filtered.map((cat) => {
                const isSelected = highlightedCategory === cat.route;
                return (
                  <button
                    key={cat.route}
                    type="button"
                    aria-current={isSelected ? 'page' : undefined}
                    onClick={() => {
                      setLocalSelected(cat.route);
                      onNavigate(cat.route);
                    }}
                    className="w-full min-h-[50px] px-3.5 py-2 rounded-full flex items-center gap-3.5 text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'var(--vish-primary-soft)' : 'transparent',
                      color: isSelected ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
                    }}
                  >
                    <VishIcon
                      type={cat.icon}
                      size={20}
                      filled={isSelected}
                      color={isSelected ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)'}
                    />
                    <span
                      className={`text-[14.5px] truncate flex-1 ${
                        isSelected ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {cat.title}
                    </span>
                  </button>
                );
              })
            )}
          </nav>
        </aside>

        {/* Right Detail Pane */}
        <main
          className={`breeze-dual-pane-detail flex flex-1 min-w-0 min-h-0 flex-col overflow-hidden ${
            isRootCategory ? 'breeze-dual-pane-root' : ''
          }`}
          style={{ backgroundColor: 'var(--breeze-bg)' }}
        >
          <SettingsDualPaneContext.Provider value={{ inDualPane: true, isRootCategory }}>
            {renderDetail(detailRoute)}
          </SettingsDualPaneContext.Provider>
        </main>
      </div>
    );
  }

  // Phone / Compact & Medium Portrait Tablet: single-pane stack layout
  return (
    <SettingsScaffold title="Settings" onBack={onBack}>
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="px-3.5 pt-1 pb-2.5 shrink-0">
          <div
            className="w-full h-11 px-4 rounded-full border flex items-center gap-2.5"
            style={{
              backgroundColor: 'var(--vish-surface)',
              borderColor: 'var(--breeze-border)',
            }}
          >
            <VishIcon type="SEARCH" size={17} color="var(--vish-on-surface-variant)" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search settings"
              className="flex-1 bg-transparent outline-none text-[14px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="p-1 cursor-pointer"
              >
                <VishIcon type="CLOSE" size={14} color="var(--vish-on-surface-variant)" />
              </button>
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 flex flex-col gap-4">
          <SettingsSection label="Preferences">
            {filtered.map((cat) => (
              <button
                key={cat.route}
                type="button"
                onClick={() => onNavigate(cat.route)}
                className="w-full px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer vish-row-interactive transition-colors"
              >
                <SettingsIconBadge icon={cat.icon} size={18} active={true} />
                <div className="flex-1 min-w-0">
                  <div
                    className="text-[15px] font-medium truncate"
                    style={{ color: 'var(--vish-on-surface)' }}
                  >
                    {cat.title}
                  </div>
                  <div
                    className="text-[12px] truncate mt-0.5"
                    style={{ color: 'var(--vish-on-surface-variant)' }}
                  >
                    {cat.subtitle}
                  </div>
                </div>
                <VishIcon type="CHEVRON_RIGHT" size={17} color="var(--vish-on-surface-variant)" />
              </button>
            ))}
          </SettingsSection>
        </div>
      </div>
    </SettingsScaffold>
  );
};

export const SettingsGeneralScreen: React.FC<{
  settings: VishSettingsState;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onNavigate: (r: BrowserRoute) => void;
  onShowStatus: (msg: string) => void;
  onBack: () => void;
}> = ({ settings, onUpdate, onNavigate, onShowStatus, onBack }) => {
  const [showLang, setShowLang] = useState(false);
  const [showTranslateLang, setShowTranslateLang] = useState(false);
  const languages = ['System', 'English', 'Español', 'Français', 'Deutsch', 'हिन्दी', '中文'];

  return (
    <SettingsScaffold title="General" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsSection label="Appearance & Identity">
          <SettingsRow
            icon="NIGHT"
            title="Night mode"
            subtitle={THEME_MODE_LABELS[settings.themeMode]}
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_NIGHT_MODE)}
          />
          <SettingsRow
            icon="USER_AGENT"
            title="User-agent"
            subtitle={getUserAgentMeta(settings.userAgentPreset).label}
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_USER_AGENT)}
          />
          <SettingsRow
            icon="GLOBE"
            title="Language"
            subtitle={settings.language}
            showChevron
            onClick={() => setShowLang(true)}
          />
          <SettingsRow
            icon="TRANSLATE"
            title="Translate page"
            subtitle={`Default target language: ${settings.translationTargetLang}`}
            showChevron
            onClick={() => setShowTranslateLang(true)}
          />
        </SettingsSection>

        <SettingsSection label="Browsing Experience">
          <SettingsToggleRow
            icon="VIDEO"
            title="External video player"
            subtitle="Open playable video links in an external player app"
            checked={settings.externalVideoPlayer}
            onChange={(v) => onUpdate((s) => ({ ...s, externalVideoPlayer: v }))}
          />
          <SettingsToggleRow
            icon="INFO"
            title="Show toast to undo closing tab"
            subtitle="The toast will not be shown if incognito mode is on"
            checked={settings.showUndoCloseToast}
            onChange={(v) => onUpdate((s) => ({ ...s, showUndoCloseToast: v }))}
          />
          <SettingsRow
            icon="EXTERNAL"
            title="Set as default browser"
            subtitle="Configure default browser in your system settings"
            showChevron
            onClick={() => onShowStatus('Open your OS settings to set a default web browser')}
          />
        </SettingsSection>
      </div>

      {showLang && (
        <ModalDialog
          title="Language"
          onDismiss={() => setShowLang(false)}
          footer={
            <button type="button" onClick={() => setShowLang(false)} className="px-3 py-1.5 cursor-pointer" style={{ color: 'var(--vish-primary)' }}>
              Close
            </button>
          }
        >
          {languages.map((lang) => (
            <label key={lang} className="flex items-center gap-3 py-2.5 cursor-pointer">
              <input
                type="radio"
                checked={settings.language === lang}
                onChange={() => {
                  onUpdate((s) => ({ ...s, language: lang }));
                  setShowLang(false);
                }}
              />
              <span>{lang}</span>
            </label>
          ))}
        </ModalDialog>
      )}

      {showTranslateLang && (
        <ModalDialog
          title="Translate target language"
          onDismiss={() => setShowTranslateLang(false)}
          footer={
            <button
              type="button"
              onClick={() => setShowTranslateLang(false)}
              className="px-3 py-1.5 cursor-pointer"
              style={{ color: 'var(--vish-primary)' }}
            >
              Close
            </button>
          }
        >
          {TRANSLATE_LANGUAGES.map((lang) => (
            <label key={lang.code} className="flex items-center gap-3 py-2.5 cursor-pointer">
              <input
                type="radio"
                checked={settings.translationTargetLang === lang.label}
                onChange={() => {
                  onUpdate((s) => ({ ...s, translationTargetLang: lang.label }));
                  onShowStatus(`Translate language set to ${lang.label}`);
                  setShowTranslateLang(false);
                }}
                className="accent-[var(--vish-primary)]"
              />
              <span>{lang.label}</span>
            </label>
          ))}
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

export const SettingsSearchScreen: React.FC<{
  settings: VishSettingsState;
  customEngines: CustomSearchEngine[];
  onAddCustomEngine: (name: string, urlTemplate: string) => void;
  onUpdateCustomEngine: (id: string, name: string, urlTemplate: string) => void;
  onDeleteCustomEngine: (id: string) => void;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({
  settings,
  customEngines,
  onAddCustomEngine,
  onUpdateCustomEngine,
  onDeleteCustomEngine,
  onUpdate,
  onBack,
}) => {
  const [showCustomUrl, setShowCustomUrl] = useState(false);
  const [customHomeUrl, setCustomHomeUrl] = useState(settings.homepageCustomUrl || 'https://');
  const [showAddEngine, setShowAddEngine] = useState(false);
  const [editing, setEditing] = useState<CustomSearchEngine | null>(null);
  const [engName, setEngName] = useState('');
  const [engTpl, setEngTpl] = useState('https://example.com/search?q=%s');

  const openEngineDialog = (ce?: CustomSearchEngine) => {
    setEditing(ce ?? null);
    setEngName(ce?.name ?? '');
    setEngTpl(ce?.urlTemplate ?? 'https://example.com/search?q=%s');
    setShowAddEngine(true);
  };

  return (
    <SettingsScaffold title="Search settings" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsSection label="Search engine">
          {SEARCH_ENGINES.map((eng) => {
            const selected = !settings.activeCustomEngineId && settings.searchEngine === eng.wire;
            return (
              <label
                key={eng.wire}
                className="flex items-center gap-3.5 px-4 py-3 cursor-pointer vish-row-interactive"
              >
                <input
                  type="radio"
                  checked={selected}
                  onChange={() =>
                    onUpdate((s) => ({ ...s, searchEngine: eng.wire, activeCustomEngineId: '' }))
                  }
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-medium">{eng.label}</div>
                  <div className="text-[11.5px] truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                    {eng.urlTemplate}
                  </div>
                </div>
              </label>
            );
          })}

          {customEngines.map((ce) => {
            const selected = settings.activeCustomEngineId === ce.id;
            return (
              <div key={ce.id} className="flex items-center gap-3.5 px-4 py-3">
                <input
                  type="radio"
                  checked={selected}
                  onChange={() => onUpdate((s) => ({ ...s, activeCustomEngineId: ce.id }))}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-medium truncate">{ce.name}</div>
                  <div className="text-[11.5px] truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                    {ce.urlTemplate}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openEngineDialog(ce)}
                  className="text-[12px] font-semibold px-2.5 py-1 rounded-full cursor-pointer breeze-hover"
                  style={{ color: 'var(--vish-primary)' }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCustomEngine(ce.id)}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
                >
                  <VishIcon type="CLOSE" size={14} />
                </button>
              </div>
            );
          })}

          <SettingsRow
            icon="PLUS"
            title="Add custom search engine"
            subtitle="Use %s as the search query placeholder"
            showChevron
            onClick={() => openEngineDialog()}
          />
        </SettingsSection>

        <SettingsSection label="Homepage">
          {([
            ['default', 'Default'],
            ['search_engine', 'Search engine page'],
            ['custom', 'Custom URL page'],
          ] as const).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-3.5 px-4 py-3.5 cursor-pointer vish-row-interactive"
            >
              <input
                type="radio"
                checked={settings.homepageMode === key}
                onChange={() => {
                  onUpdate((s) => ({ ...s, homepageMode: key }));
                  if (key === 'custom') {
                    setCustomHomeUrl(settings.homepageCustomUrl || 'https://');
                    setShowCustomUrl(true);
                  }
                }}
              />
              <span className="text-[15px] font-medium truncate">
                {key === 'custom' && settings.homepageCustomUrl
                  ? `Custom: ${settings.homepageCustomUrl}`
                  : label}
              </span>
            </label>
          ))}
        </SettingsSection>

        <SettingsSection label="Search toolbar & suggestions">
          <div className="px-4 py-3.5 flex flex-col gap-2.5">
            <div className="text-[12px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
              Preview (appears on search-engine result pages only)
            </div>
            <SearchEngineToolbar
              current={settings.searchEngine}
              onSelect={(eng) =>
                onUpdate((s) => ({ ...s, searchEngine: eng, activeCustomEngineId: '' }))
              }
            />
            <ReferenceSearchBarPreview
              searchEngine={settings.searchEngine}
              toolbarMode={settings.toolbarUiMode}
            />
          </div>
          <SettingsToggleRow
            icon="TOOLBARS"
            title="Search toolbar"
            subtitle="Show on search result pages only"
            checked={settings.searchToolbarEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, searchToolbarEnabled: v }))}
          />
          <SettingsToggleRow
            icon="SEARCH"
            title="Search suggestions"
            subtitle="Bookmarks / Favorites / History"
            checked={settings.searchSuggestionsEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, searchSuggestionsEnabled: v }))}
          />
        </SettingsSection>

        <SettingsSection label="Incognito">
          <SettingsRow
            icon="INCOGNITO"
            title="Incognito search engine"
            subtitle={
              settings.incognitoSearchEngine === 'same_as_normal'
                ? 'Same as normal'
                : getSearchEngineMeta(settings.incognitoSearchEngine).label
            }
            onClick={() => {
              const opts = ['same_as_normal', ...SEARCH_ENGINES.map((e) => e.wire)];
              const idx = (opts.indexOf(settings.incognitoSearchEngine) + 1) % opts.length;
              onUpdate((s) => ({ ...s, incognitoSearchEngine: opts[idx] }));
            }}
          />
          <SettingsRow
            icon="SEARCH_OFF"
            title="Incognito search suggestions"
            subtitle={
              settings.incognitoSearchSuggestions === 'on'
                ? 'Always on'
                : settings.incognitoSearchSuggestions === 'off'
                  ? 'Always off'
                  : 'Same as normal'
            }
            onClick={() => {
              const opts: Array<'same_as_normal' | 'on' | 'off'> = ['same_as_normal', 'on', 'off'];
              const idx = (opts.indexOf(settings.incognitoSearchSuggestions) + 1) % opts.length;
              onUpdate((s) => ({ ...s, incognitoSearchSuggestions: opts[idx] }));
            }}
          />
          <SettingsToggleRow
            icon="HISTORY"
            title="Show search history in Incognito Mode"
            subtitle="Include saved search history as suggestions in Incognito"
            checked={settings.showSearchHistoryInIncognito}
            onChange={(v) => onUpdate((s) => ({ ...s, showSearchHistoryInIncognito: v }))}
          />
          <SettingsToggleRow
            icon="LOCK"
            title="Remember browsing mode"
            subtitle={settings.rememberBrowsingMode === 'incognito' ? 'Reopen in Incognito mode' : 'Reopen in Normal mode'}
            checked={settings.rememberBrowsingMode === 'incognito'}
            onChange={(v) => onUpdate((s) => ({ ...s, rememberBrowsingMode: v ? 'incognito' : 'normal' }))}
          />
        </SettingsSection>
      </div>

      {showCustomUrl && (
        <ModalDialog
          title="Custom homepage URL"
          onDismiss={() => setShowCustomUrl(false)}
          footer={
            <>
              <button type="button" onClick={() => setShowCustomUrl(false)} className="px-3 py-1.5 cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = customHomeUrl.trim();
                  if (/^https?:\/\//i.test(trimmed)) {
                    onUpdate((s) => ({ ...s, homepageMode: 'custom', homepageCustomUrl: trimmed }));
                    setShowCustomUrl(false);
                  }
                }}
                className="px-3 py-1.5 font-medium cursor-pointer"
                style={{ color: 'var(--vish-primary)' }}
              >
                Save
              </button>
            </>
          }
        >
          <input
            value={customHomeUrl}
            onChange={(e) => setCustomHomeUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
            style={{ borderColor: 'var(--vish-outline)' }}
          />
        </ModalDialog>
      )}

      {showAddEngine && (
        <ModalDialog
          title={editing ? 'Edit search engine' : 'Add custom search engine'}
          onDismiss={() => setShowAddEngine(false)}
          footer={
            <>
              <button type="button" onClick={() => setShowAddEngine(false)} className="px-3 py-1.5 cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={!engName.trim() || !/^https?:\/\//i.test(engTpl) || !engTpl.includes('%s')}
                onClick={() => {
                  if (editing) onUpdateCustomEngine(editing.id, engName, engTpl);
                  else onAddCustomEngine(engName, engTpl);
                  setShowAddEngine(false);
                }}
                className="px-3 py-1.5 font-medium cursor-pointer disabled:opacity-40"
                style={{ color: 'var(--vish-primary)' }}
              >
                Save
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <input
              value={engName}
              onChange={(e) => setEngName(e.target.value)}
              placeholder="Name"
              className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
              style={{ borderColor: 'var(--vish-outline)' }}
            />
            <input
              value={engTpl}
              onChange={(e) => setEngTpl(e.target.value)}
              placeholder="URL template (must include %s)"
              className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
              style={{ borderColor: 'var(--vish-outline)' }}
            />
          </div>
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

export const SettingsAdBlockScreen: React.FC<{
  settings: VishSettingsState;
  blockedCount: number;
  blockedBytesSaved: number;
  subscriptions: FilterSubscription[];
  blockedElements: BlockedElementRule[];
  onToggleSub: (id: string, enabled: boolean) => void;
  onAddSub: (name: string, url: string) => void;
  onRefreshSub: (id: string) => void;
  onRemoveSub: (id: string) => void;
  onRemoveBlockedElement: (id: string) => void;
  onAddBlockedElement: (host: string, selector: string) => void;
  onOpenBlockElements?: () => void;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({
  settings,
  blockedCount,
  blockedBytesSaved,
  subscriptions,
  blockedElements,
  onToggleSub,
  onAddSub,
  onRefreshSub,
  onRemoveSub,
  onRemoveBlockedElement,
  onAddBlockedElement,
  onOpenBlockElements,
  onUpdate,
  onBack,
}) => {
  const [filtersText, setFiltersText] = useState(settings.customFilters);
  const [showAddSub, setShowAddSub] = useState(false);
  const [subName, setSubName] = useState('');
  const [subUrl, setSubUrl] = useState('https://');
  const [showMarkAd, setShowMarkAd] = useState(false);
  const [markHost, setMarkHost] = useState('');
  const [markSelector, setMarkSelector] = useState('');

  return (
    <SettingsScaffold title="Ad blocking" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsSection label="Protection">
          <SettingsToggleRow
            icon="SHIELD_CHECK"
            title="Ad blocking"
            subtitle={
              settings.adBlockEnabled
                ? `Enabled: ${blockedCount} ads blocked, ${formatBytes(blockedBytesSaved)} saved`
                : 'Disabled'
            }
            checked={settings.adBlockEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, adBlockEnabled: v }))}
          />
          <SettingsToggleRow
            icon="BAN"
            title="Enable built-in filters"
            subtitle="Built-in filters block common ad & tracker domains"
            checked={settings.adBlockBuiltinEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, adBlockBuiltinEnabled: v }))}
          />
          <SettingsRow
            icon="BAN"
            title="Block elements"
            subtitle="Pick and hide unwanted elements on the current page"
            showChevron
            onClick={() => {
              if (onOpenBlockElements) onOpenBlockElements();
              else setShowMarkAd(true);
            }}
          />
        </SettingsSection>

        <SettingsSection
          label="Filter subscriptions"
          trailing={
            <button
              type="button"
              onClick={() => subscriptions.filter((s) => s.enabled).forEach((s) => onRefreshSub(s.id))}
              className="text-[12px] font-semibold cursor-pointer"
              style={{ color: 'var(--vish-primary)' }}
            >
              Update all
            </button>
          }
        >
          {subscriptions.map((sub) => (
            <div key={sub.id} className="px-4 py-3.5 flex items-center gap-3">
              <SettingsIconBadge icon="GLOBE" size={18} active={sub.enabled} />
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-medium truncate">{sub.name}</div>
                <div className="text-[12px] truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                  {sub.ruleCount > 0 ? `${sub.ruleCount} rules` : sub.url}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRefreshSub(sub.id)}
                className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full cursor-pointer breeze-hover"
                style={{ color: 'var(--vish-primary)' }}
              >
                Update
              </button>
              <VishSwitch checked={sub.enabled} onChange={(v) => onToggleSub(sub.id, v)} ariaLabel={sub.name} />
              {sub.id.startsWith('sub_') && (
                <button
                  type="button"
                  onClick={() => onRemoveSub(sub.id)}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
                >
                  <VishIcon type="CLOSE" size={14} />
                </button>
              )}
            </div>
          ))}
          <SettingsRow
            icon="PLUS"
            title="Add subscription"
            subtitle="Add an Adblock Plus filter list URL"
            showChevron
            onClick={() => setShowAddSub(true)}
          />
          <SettingsRow
            icon="RELOAD"
            title="Update interval"
            subtitle={settings.adBlockUpdateInterval}
            onClick={() => {
              const opts = ['Never', 'Daily', 'Weekly'];
              const idx = (opts.indexOf(settings.adBlockUpdateInterval) + 1) % opts.length;
              onUpdate((s) => ({ ...s, adBlockUpdateInterval: opts[idx] }));
            }}
          />
        </SettingsSection>

        {blockedElements.length > 0 && (
          <SettingsSection
            label={`Blocked elements (${blockedElements.length})`}
            trailing={
              <button
                type="button"
                onClick={() => setShowMarkAd(true)}
                className="text-[12px] font-semibold cursor-pointer"
                style={{ color: 'var(--vish-primary)' }}
              >
                Add rule
              </button>
            }
          >
            {blockedElements.map((rule) => (
              <div key={rule.id} className="px-4 py-3 flex items-center gap-3">
                <SettingsIconBadge icon="BAN" size={17} />
                <div className="flex-1 min-w-0">
                  <div className="text-[14.5px] font-medium truncate">{rule.host}</div>
                  <div className="text-[11.5px] truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                    {rule.cssSelector}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveBlockedElement(rule.id)}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
                >
                  <VishIcon type="CLOSE" size={14} />
                </button>
              </div>
            ))}
          </SettingsSection>
        )}

        <SettingsSection label="Custom filters">
          <div className="px-4 py-4 flex flex-col gap-3">
            <div className="text-[12.5px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
              One domain or ||domain^ rule per line
            </div>
            <textarea
              value={filtersText}
              onChange={(e) => setFiltersText(e.target.value)}
              placeholder="||ads.example.com^"
              className="w-full h-32 p-3.5 rounded-2xl border outline-none text-[13px] font-mono"
              style={{
                backgroundColor: 'var(--breeze-input)',
                borderColor: 'var(--breeze-border)',
              }}
            />
            <button
              type="button"
              onClick={() => onUpdate((s) => ({ ...s, customFilters: filtersText }))}
              className="self-start px-5 py-2.5 rounded-full text-[13.5px] font-semibold cursor-pointer active:scale-95 transition-transform"
              style={{ backgroundColor: 'var(--vish-primary)', color: 'var(--vish-on-primary)' }}
            >
              Save filters
            </button>
          </div>
        </SettingsSection>
      </div>

      {showAddSub && (
        <ModalDialog
          title="Add filter subscription"
          onDismiss={() => setShowAddSub(false)}
          footer={
            <>
              <button type="button" onClick={() => setShowAddSub(false)} className="px-3 py-1.5 cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={!subName.trim() || !/^https?:\/\//i.test(subUrl)}
                onClick={() => {
                  onAddSub(subName, subUrl);
                  setSubName('');
                  setSubUrl('https://');
                  setShowAddSub(false);
                }}
                className="px-3 py-1.5 font-medium cursor-pointer disabled:opacity-40"
                style={{ color: 'var(--vish-primary)' }}
              >
                Add
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <input
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="List name"
              className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
              style={{ borderColor: 'var(--vish-outline)' }}
            />
            <input
              value={subUrl}
              onChange={(e) => setSubUrl(e.target.value)}
              placeholder="https://...txt"
              className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
              style={{ borderColor: 'var(--vish-outline)' }}
            />
          </div>
        </ModalDialog>
      )}

      {showMarkAd && (
        <ModalDialog
          title="Add element rule"
          onDismiss={() => setShowMarkAd(false)}
          footer={
            <>
              <button type="button" onClick={() => setShowMarkAd(false)} className="px-3 py-1.5 cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={!markSelector.trim()}
                onClick={() => {
                  onAddBlockedElement(markHost || '*', markSelector);
                  setMarkHost('');
                  setMarkSelector('');
                  setShowMarkAd(false);
                }}
                className="px-3 py-1.5 font-medium cursor-pointer disabled:opacity-40"
                style={{ color: 'var(--vish-primary)' }}
              >
                Save rule
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <input
              value={markHost}
              onChange={(e) => setMarkHost(e.target.value)}
              placeholder="Host (e.g. example.com or *)"
              className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
              style={{ borderColor: 'var(--vish-outline)' }}
            />
            <input
              value={markSelector}
              onChange={(e) => setMarkSelector(e.target.value)}
              placeholder="CSS selector (e.g. .banner-ad)"
              className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
              style={{ borderColor: 'var(--vish-outline)' }}
            />
          </div>
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

const BreezeSwitch: React.FC<{ checked: boolean; onToggle: () => void; label: string }> = ({
  checked,
  onToggle,
  label,
}) => (
  <VishSwitch checked={checked} onChange={() => onToggle()} ariaLabel={label} />
);

const BreezeSettingIcon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    className="w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0"
    style={{ backgroundColor: 'var(--vish-primary-soft)', color: 'var(--vish-primary)' }}
  >
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  </div>
);

export const SettingsDownloadsScreen: React.FC<{
  settings: VishSettingsState;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
  focusGrabberSeq?: number;
}> = ({ settings, onUpdate, onBack, focusGrabberSeq = 0 }) => {
  const [showPath, setShowPath] = useState(false);
  const [pathDraft, setPathDraft] = useState(settings.defaultDownloadPath);
  const [showScheduleClock, setShowScheduleClock] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const grabberSectionRef = useRef<HTMLElement | null>(null);
  const [highlightGrabber, setHighlightGrabber] = useState(false);

  useEffect(() => {
    if (!focusGrabberSeq) return;
    const tScroll = window.setTimeout(() => {
      grabberSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setHighlightGrabber(true);
    }, 80);
    const tClear = window.setTimeout(() => setHighlightGrabber(false), 1850);
    return () => {
      window.clearTimeout(tScroll);
      window.clearTimeout(tClear);
    };
  }, [focusGrabberSeq]);

  const speedLimitMB = Math.max(1, Math.min(50, Math.round((settings.speedLimitKbps || 10240) / 1024)));
  const currentParts = [1, 2, 4, 8, 16].includes(settings.splitParts) ? settings.splitParts : 8;

  return (
    <div
      className="breeze-scaffold-root w-full h-full flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--breeze-bg)', color: 'var(--breeze-text)' }}
    >
      <div
        className="w-full h-full flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--breeze-bg)' }}
      >
        {/* Header */}
        <header
          className="breeze-scaffold-header h-[58px] shrink-0 flex items-center gap-2 px-3 border-b"
          style={{ backgroundColor: 'var(--breeze-bg)', borderColor: 'var(--breeze-divider)' }}
        >
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="breeze-scaffold-back w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-92 transition-all breeze-hover"
          >
            <VishIcon type="ARROW_LEFT" size={21} />
          </button>
          <span className="breeze-scaffold-title text-[20px] font-semibold tracking-[-0.015em]">
            Downloads
          </span>
        </header>

        {/* Scrollable Body */}
        <div className="breeze-settings-downloads-body flex-1 overflow-y-auto px-4 pt-4 pb-10 no-scrollbar">
          {/* DOWNLOAD ENGINE */}
          <section className="mb-5">
            <div className="px-1 pb-2 text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--breeze-section-label)' }}>
              Download Engine
            </div>
            <div className="rounded-[20px] border overflow-hidden" style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}>
              {/* Parallel Download Parts */}
              <div>
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <BreezeSettingIcon>
                      <path d="M4 6h16M4 12h16M4 18h16" />
                    </BreezeSettingIcon>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold">Parallel Download Parts</div>
                      <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                        Split files into segments for faster downloads
                      </div>
                    </div>
                  </div>
                  <span className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--breeze-accent)' }}>
                    {currentParts}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 px-4 pb-3.5">
                  {[1, 2, 4, 8, 16].map((n) => {
                    const active = currentParts === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => onUpdate((s) => ({ ...s, splitParts: n }))}
                        className="rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold border cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--breeze-accent)' : 'var(--breeze-input)',
                          borderColor: active ? 'var(--breeze-accent)' : 'var(--breeze-border)',
                          color: active ? 'var(--breeze-on-accent)' : 'var(--breeze-muted)',
                        }}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Max Concurrent Downloads */}
              <div style={{ borderTop: '1px solid var(--breeze-divider)' }}>
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <BreezeSettingIcon>
                      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                    </BreezeSettingIcon>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold">Max Concurrent Downloads</div>
                      <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                        Number of active downloads at the same time
                      </div>
                    </div>
                  </div>
                  <span className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--breeze-accent)' }}>
                    {settings.maxConcurrentDownloads}
                  </span>
                </div>
                <div className="px-4 pb-3.5">
                  <input
                    type="range"
                    min={1}
                    max={8}
                    value={settings.maxConcurrentDownloads}
                    onChange={(e) => onUpdate((s) => ({ ...s, maxConcurrentDownloads: Number(e.target.value) }))}
                    className="w-full cursor-pointer"
                    style={{ accentColor: 'var(--breeze-accent)' }}
                  />
                </div>
              </div>

              {/* Speed Limit */}
              <div style={{ borderTop: '1px solid var(--breeze-divider)' }}>
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <BreezeSettingIcon>
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 12l4-4" />
                    </BreezeSettingIcon>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold">Speed Limit</div>
                      <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                        {settings.downloadSpeedLimitEnabled
                          ? `Limited to ${speedLimitMB} MB/s`
                          : 'Unlimited download speed'}
                      </div>
                    </div>
                  </div>
                  <BreezeSwitch
                    label="Speed Limit"
                    checked={settings.downloadSpeedLimitEnabled}
                    onToggle={() =>
                      onUpdate((s) => ({
                        ...s,
                        downloadSpeedLimitEnabled: !s.downloadSpeedLimitEnabled,
                        speedLimitKbps: s.speedLimitKbps > 0 ? s.speedLimitKbps : 10240,
                      }))
                    }
                  />
                </div>
                {settings.downloadSpeedLimitEnabled && (
                  <div className="px-4 pb-3.5">
                    <input
                      type="range"
                      min={1}
                      max={50}
                      value={speedLimitMB}
                      onChange={(e) =>
                        onUpdate((s) => ({ ...s, speedLimitKbps: Number(e.target.value) * 1024 }))
                      }
                      className="w-full cursor-pointer"
                      style={{ accentColor: 'var(--breeze-accent)' }}
                    />
                  </div>
                )}
              </div>

              {/* Retry Count */}
              <div style={{ borderTop: '1px solid var(--breeze-divider)' }}>
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <BreezeSettingIcon>
                      <path d="M21 12a9 9 0 11-2.64-6.36" />
                      <path d="M21 3v6h-6" />
                    </BreezeSettingIcon>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold">Retry Count</div>
                      <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                        Max automatic retries after failure (0 = unlimited)
                      </div>
                    </div>
                  </div>
                  <span className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--breeze-accent)' }}>
                    {settings.retryCount === 0 ? '∞' : settings.retryCount}
                  </span>
                </div>
                <div className="px-4 pb-3.5">
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={settings.retryCount}
                    onChange={(e) => onUpdate((s) => ({ ...s, retryCount: Number(e.target.value) }))}
                    className="w-full cursor-pointer"
                    style={{ accentColor: 'var(--breeze-accent)' }}
                  />
                </div>
              </div>

              {/* Retry Interval */}
              <div style={{ borderTop: '1px solid var(--breeze-divider)' }}>
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <BreezeSettingIcon>
                      <circle cx="12" cy="13" r="8" />
                      <path d="M12 9v4l2.5 1.5M9 2h6" />
                    </BreezeSettingIcon>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold">Retry Interval</div>
                      <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                        Wait time between retry attempts (1–60s)
                      </div>
                    </div>
                  </div>
                  <span className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--breeze-accent)' }}>
                    {settings.retryIntervalSec}s
                  </span>
                </div>
                <div className="px-4 pb-3.5">
                  <input
                    type="range"
                    min={1}
                    max={60}
                    step={1}
                    value={settings.retryIntervalSec}
                    onChange={(e) => onUpdate((s) => ({ ...s, retryIntervalSec: Number(e.target.value) }))}
                    className="w-full cursor-pointer"
                    style={{ accentColor: 'var(--breeze-accent)' }}
                  />
                </div>
              </div>

              {/* Download Manager */}
              <button
                type="button"
                onClick={() => onUpdate((s) => ({ ...s, useExternalDownloader: !s.useExternalDownloader }))}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer breeze-row-hover transition-colors"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
                    <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Download Manager</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      {settings.useExternalDownloader
                        ? 'External download manager'
                        : 'Built-in multi-part engine'}
                    </div>
                  </div>
                </div>
                <span
                  className="rounded-full px-3 py-1 text-[11.5px] font-semibold shrink-0"
                  style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                >
                  {settings.useExternalDownloader ? 'External' : 'Built-in'}
                </span>
              </button>

              {/* Duplicate File Handling */}
              <button
                type="button"
                onClick={() => {
                  const values = Object.values(DuplicatePolicy);
                  const idx = (values.indexOf(settings.duplicatePolicy) + 1) % values.length;
                  onUpdate((s) => ({ ...s, duplicatePolicy: values[idx] }));
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer breeze-row-hover transition-colors"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <rect x="9" y="9" width="13" height="13" rx="2" />
                    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Duplicate File Handling</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      {DUPLICATE_POLICY_LABELS[settings.duplicatePolicy]}
                    </div>
                  </div>
                </div>
                <span className="text-[11.5px] font-semibold shrink-0" style={{ color: 'var(--breeze-accent)' }}>
                  Change
                </span>
              </button>
            </div>
          </section>

          {/* SCHEDULE */}
          <section className="mb-5">
            <div className="px-1 pb-2 text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--breeze-section-label)' }}>
              Schedule
            </div>
            <div className="rounded-[20px] border overflow-hidden" style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}>
              <button
                type="button"
                onClick={() => setShowScheduleClock(true)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer breeze-row-hover transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Default Schedule Time</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Tap to pick hours, minutes &amp; AM/PM
                    </div>
                  </div>
                </div>
                <span
                  className="rounded-full px-3 py-1.5 text-[12px] font-semibold shrink-0 tabular-nums"
                  style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                >
                  {formatTime12h(settings.defaultScheduleTime || '02:00')}
                </span>
              </button>

              <div
                className="flex items-center justify-between gap-3 px-4 py-3.5"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Auto-start Scheduled</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Begin queued downloads automatically at set time
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Auto-start Scheduled"
                  checked={settings.scheduleDownloadEnabled}
                  onToggle={() => onUpdate((s) => ({ ...s, scheduleDownloadEnabled: !s.scheduleDownloadEnabled }))}
                />
              </div>
            </div>
          </section>

          {/* NETWORK & STORAGE */}
          <section className="mb-5">
            <div className="px-1 pb-2 text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--breeze-section-label)' }}>
              Network &amp; Storage
            </div>
            <div className="rounded-[20px] border overflow-hidden" style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}>
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <path d="M5 12.55a11 11 0 0114.08 0M1.42 9a16 16 0 0121.16 0M8.53 16.11a6 6 0 016.95 0M12 20h.01" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Download Only on Wi-Fi</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Pause active transfers on mobile data
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Download Only on Wi-Fi"
                  checked={settings.downloadWifiOnly}
                  onToggle={() => onUpdate((s) => ({ ...s, downloadWifiOnly: !s.downloadWifiOnly }))}
                />
              </div>

              <div
                className="flex items-center justify-between gap-3 px-4 py-3.5"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <path d="M23 4v6h-6M1 20v-6h6" />
                    <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Auto-Resume on Reconnect</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Continue interrupted downloads when online
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Auto-Resume on Reconnect"
                  checked={settings.downloadAutoResume}
                  onToggle={() => onUpdate((s) => ({ ...s, downloadAutoResume: !s.downloadAutoResume }))}
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setPathDraft(settings.defaultDownloadPath);
                  setShowPath(true);
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer breeze-row-hover transition-colors"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Download Path</div>
                    <div className="text-[12px] break-all leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      {settings.defaultDownloadPath}
                    </div>
                  </div>
                </div>
                <span className="text-[11.5px] font-semibold shrink-0" style={{ color: 'var(--breeze-accent)' }}>
                  {copiedPath ? 'Copied' : 'Edit'}
                </span>
              </button>
            </div>
          </section>

          {/* NOTIFICATIONS */}
          <section className="mb-4">
            <div className="px-1 pb-2 text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--breeze-section-label)' }}>
              Notifications
            </div>
            <div className="rounded-[20px] border overflow-hidden" style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}>
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 010 7.07" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Download Complete Sound</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Play subtle chime when a file finishes
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Download Complete Sound"
                  checked={settings.downloadCompleteSound}
                  onToggle={() => onUpdate((s) => ({ ...s, downloadCompleteSound: !s.downloadCompleteSound }))}
                />
              </div>

              <div
                className="flex items-center justify-between gap-3 px-4 py-3.5"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 01-3.46 0" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Show Progress Notification</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Display live speed and ETA in Downloads
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Show Progress Notification"
                  checked={settings.downloadProgressNotif}
                  onToggle={() => onUpdate((s) => ({ ...s, downloadProgressNotif: !s.downloadProgressNotif }))}
                />
              </div>
            </div>
          </section>

          {/* MEDIA GRABBER */}
          <section ref={grabberSectionRef} className="mb-4 scroll-mt-3">
            <div
              className="px-1 pb-2 text-[11.5px] font-bold uppercase tracking-[0.08em] transition-colors duration-300"
              style={{ color: highlightGrabber ? 'var(--breeze-accent)' : 'var(--breeze-section-label)' }}
            >
              Media Grabber
            </div>
            <div
              className="rounded-[20px] border overflow-hidden transition-all duration-300"
              style={{
                backgroundColor: 'var(--breeze-card)',
                borderColor: highlightGrabber ? 'var(--breeze-accent)' : 'var(--breeze-border)',
                boxShadow: highlightGrabber ? '0 0 0 2px var(--vish-primary-soft)' : undefined,
              }}
            >
              {/* Disable Images */}
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--breeze-image-bg)', color: 'var(--breeze-image)' }}
                  >
                    <VishIcon type="IMAGES" size={19} color="var(--breeze-image)" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Disable Images</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Grabber will not scan or show image files
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Disable Images"
                  checked={settings.grabberDisableImages}
                  onToggle={() => onUpdate((s) => ({ ...s, grabberDisableImages: !s.grabberDisableImages }))}
                />
              </div>

              {/* Disable Files */}
              <div
                className="flex items-center justify-between gap-3 px-4 py-3.5"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--breeze-archive-bg)', color: 'var(--breeze-archive)' }}
                  >
                    <VishIcon type="FILE" size={19} color="var(--breeze-archive)" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Disable Files</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Skip archives, APKs, and document files
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Disable Files"
                  checked={settings.grabberDisableDocuments}
                  onToggle={() => onUpdate((s) => ({ ...s, grabberDisableDocuments: !s.grabberDisableDocuments }))}
                />
              </div>

              {/* Disable Audio */}
              <div
                className="flex items-center justify-between gap-3 px-4 py-3.5"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--breeze-audio-bg)', color: 'var(--breeze-audio)' }}
                  >
                    <VishIcon type="AUDIO" size={19} color="var(--breeze-audio)" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Disable Audio</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Skip audio streams and music tracks
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Disable Audio"
                  checked={settings.grabberDisableAudio}
                  onToggle={() => onUpdate((s) => ({ ...s, grabberDisableAudio: !s.grabberDisableAudio }))}
                />
              </div>

              {/* Default Sort Order */}
              <div
                className="flex items-center justify-between gap-3 px-4 py-3.5"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <path d="M3 6h18M7 12h10M11 18h2" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Default Sort Order</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Order grabbed media by quality or file size
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(['quality', 'size'] as const).map((mode) => {
                    const active = settings.grabberDefaultSort === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdate((s) => ({ ...s, grabberDefaultSort: mode }))}
                        className="rounded-full px-3 py-1.5 text-[11.5px] font-semibold border cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--breeze-accent)' : 'var(--breeze-input)',
                          borderColor: active ? 'var(--breeze-accent)' : 'var(--breeze-border)',
                          color: active ? 'var(--breeze-on-accent)' : 'var(--breeze-muted)',
                        }}
                      >
                        {mode === 'quality' ? 'Quality' : 'File Size'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Auto-scan on Open */}
              <div
                className="flex items-center justify-between gap-3 px-4 py-3.5"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <circle cx="11" cy="11" r="7" />
                    <path d="M20 20l-3.5-3.5" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Auto-scan on Open</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Scan the active page automatically when opening Grabber
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Auto-scan on Open"
                  checked={settings.grabberAutoScan}
                  onToggle={() => onUpdate((s) => ({ ...s, grabberAutoScan: !s.grabberAutoScan }))}
                />
              </div>

              {/* Auto-show Grabber Button */}
              <div
                className="flex items-center justify-between gap-3 px-4 py-3.5"
                style={{ borderTop: '1px solid var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BreezeSettingIcon>
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                    <path d="M7 10l5 5 5-5M12 15V3" />
                  </BreezeSettingIcon>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold">Auto-show Sniffer Button</div>
                    <div className="text-[12px] leading-[1.35]" style={{ color: 'var(--breeze-muted)' }}>
                      Highlight detected media icon when video or audio loads
                    </div>
                  </div>
                </div>
                <BreezeSwitch
                  label="Auto-show Sniffer Button"
                  checked={settings.showSnifferButtonAuto}
                  onToggle={() => onUpdate((s) => ({ ...s, showSnifferButtonAuto: !s.showSnifferButtonAuto }))}
                />
              </div>
            </div>
          </section>
        </div>
      </div>

      {showPath && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--breeze-scrim)' }}
          onClick={() => setShowPath(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-[26px] border p-5"
            style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)', boxShadow: 'var(--breeze-modal-shadow)' }}
          >
            <div className="text-[16px] font-bold mb-3">Download Path</div>
            <input
              value={pathDraft}
              onChange={(e) => setPathDraft(e.target.value)}
              className="w-full rounded-[12px] border px-3 py-2.5 text-[13.5px] outline-none"
              style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)', color: 'var(--breeze-text)' }}
            />
            <div className="flex items-center justify-between gap-2 mt-4">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(settings.defaultDownloadPath).catch(() => {});
                  setCopiedPath(true);
                  window.setTimeout(() => setCopiedPath(false), 1800);
                  setShowPath(false);
                }}
                className="rounded-full px-3.5 py-2 text-[12px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
              >
                Copy
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPath(false)}
                  className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdate((s) => ({
                      ...s,
                      defaultDownloadPath: pathDraft.trim() || '/storage/emulated/0/Download/Breeze',
                    }));
                    setShowPath(false);
                  }}
                  className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--breeze-accent)', color: 'var(--breeze-on-accent)' }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showScheduleClock && (
        <AnalogClockTimeDialog
          value={settings.defaultScheduleTime || '02:00'}
          title="Default Schedule Time"
          onConfirm={(hhmm) => {
            onUpdate((s) => ({ ...s, defaultScheduleTime: hhmm }));
            setShowScheduleClock(false);
          }}
          onDismiss={() => setShowScheduleClock(false)}
        />
      )}
    </div>
  );
};

const SECURE_DNS_OPTIONS: Array<{ key: VishSettingsState['secureDnsMode']; label: string }> = [
  { key: 'off', label: 'Off' },
  { key: 'auto', label: 'Automatic' },
  { key: 'cloudflare', label: 'Cloudflare' },
  { key: 'quad9', label: 'Quad9' },
  { key: 'adguard', label: 'AdGuard' },
];

const CLIPBOARD_OPTIONS: Array<{ sec: number; label: string }> = [
  { sec: 0, label: 'Off' },
  { sec: 30, label: '30 seconds' },
  { sec: 60, label: '1 minute' },
  { sec: 300, label: '5 minutes' },
];

const AUTOFILL_SERVICE_OPTIONS: Array<{ key: VishSettingsState['autofillService']; label: string }> = [
  { key: 'vish', label: 'Breeze Built-in' },
  { key: 'system', label: 'System autofill' },
  { key: 'none', label: 'None' },
];

const GroupedIconRow: React.FC<{
  icon: VishIconType;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onClick?: () => void;
}> = ({ icon, title, subtitle, trailing, onClick }) => (
  <SettingsRow
    icon={icon}
    title={title}
    subtitle={subtitle}
    trailing={trailing}
    onClick={onClick}
  />
);

export const SettingsPrivacyScreen: React.FC<{
  settings: VishSettingsState;
  siteCount: number;
  credentialCount: number;
  onClearData: (cache: boolean, form: boolean, webStorage: boolean, cookies: boolean) => void;
  onOpenClearData?: () => void;
  onNavigate: (r: BrowserRoute) => void;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({ settings, siteCount, credentialCount, onClearData, onOpenClearData, onNavigate, onUpdate, onBack }) => {
  const [showClearFallback, setShowClearFallback] = useState(false);
  const [cCache, setCCache] = useState(true);
  const [cForm, setCForm] = useState(true);
  const [cStorage, setCStorage] = useState(false);
  const [cCookies, setCCookies] = useState(false);
  const [showDnsModal, setShowDnsModal] = useState(false);
  const [showClipboardModal, setShowClipboardModal] = useState(false);
  const [showAutofillModal, setShowAutofillModal] = useState(false);

  const dnsLabel =
    SECURE_DNS_OPTIONS.find((o) => o.key === settings.secureDnsMode)?.label ?? 'Off';
  const clipLabel =
    CLIPBOARD_OPTIONS.find((o) => o.sec === settings.autoClearClipboardSec)?.label ?? 'Off';
  const autofillLabel =
    settings.autofillService === 'none'
      ? 'No autofill service selected. Tap to choose one'
      : 'A service is active. Tap to change it';
  const clearOnExitActive = settings.clearOnExitCache || settings.clearOnExitCookies;

  return (
    <SettingsScaffold title="Privacy & Security" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsSection label="Privacy & Security">
          <GroupedIconRow
            icon="GLOBE"
            title="Use generic User-Agent"
            subtitle="Hides your Android version to reduce fingerprinting"
            onClick={() => onUpdate((s) => ({ ...s, useGenericUserAgent: !s.useGenericUserAgent }))}
            trailing={
              <VishSwitch
                checked={settings.useGenericUserAgent}
                onChange={(v) => onUpdate((s) => ({ ...s, useGenericUserAgent: v }))}
              />
            }
          />
          <GroupedIconRow
            icon="LOCK"
            title="HTTPS-Only Mode"
            subtitle="Redirect HTTP connections to HTTPS and block sites that don't support it"
            onClick={() => onUpdate((s) => ({ ...s, httpsOnlyMode: !s.httpsOnlyMode }))}
            trailing={
              <VishSwitch
                checked={settings.httpsOnlyMode}
                onChange={(v) => onUpdate((s) => ({ ...s, httpsOnlyMode: v }))}
              />
            }
          />
          <GroupedIconRow
            icon="SHIELD_CHECK"
            title="Strict certificate checking"
            subtitle="Never allow continuing to sites with invalid security certificates"
            onClick={() =>
              onUpdate((s) => ({
                ...s,
                strictCertificateChecking: !s.strictCertificateChecking,
                ignoreSslWarnings: !s.strictCertificateChecking ? false : s.ignoreSslWarnings,
              }))
            }
            trailing={
              <VishSwitch
                checked={settings.strictCertificateChecking}
                onChange={(v) =>
                  onUpdate((s) => ({
                    ...s,
                    strictCertificateChecking: v,
                    ignoreSslWarnings: v ? false : s.ignoreSslWarnings,
                  }))
                }
              />
            }
          />
          <GroupedIconRow
            icon="SHIELD_ALERT"
            title="Website isolation"
            subtitle="Runs websites in separate processes to better protect your data across tabs. Experimental: may use more memory and affect stability or how some sites work"
            onClick={() => onUpdate((s) => ({ ...s, websiteIsolation: !s.websiteIsolation }))}
            trailing={
              <VishSwitch
                checked={settings.websiteIsolation}
                onChange={(v) => onUpdate((s) => ({ ...s, websiteIsolation: v }))}
              />
            }
          />
          <GroupedIconRow
            icon="EYE_OFF"
            title="Send Do Not Track request"
            subtitle="Asks websites not to track you. Websites may choose to ignore it"
            onClick={() => onUpdate((s) => ({ ...s, doNotTrack: !s.doNotTrack }))}
            trailing={
              <VishSwitch
                checked={settings.doNotTrack}
                onChange={(v) => onUpdate((s) => ({ ...s, doNotTrack: v }))}
              />
            }
          />
          <GroupedIconRow
            icon="DNS"
            title="Secure DNS"
            subtitle={dnsLabel}
            onClick={() => setShowDnsModal(true)}
          />
        </SettingsSection>

        <SettingsSection label="Data and device protection" sentenceCase>
          <GroupedIconRow
            icon="FINGERPRINT"
            title="App lock"
            subtitle="Require your fingerprint, face, or screen lock to open the app"
            onClick={() => onUpdate((s) => ({ ...s, appLockEnabled: !s.appLockEnabled }))}
            trailing={
              <VishSwitch
                checked={settings.appLockEnabled}
                onChange={(v) => onUpdate((s) => ({ ...s, appLockEnabled: v }))}
              />
            }
          />
          <GroupedIconRow
            icon="SCREENSHOT_OFF"
            title="Block screenshots"
            subtitle="Prevents screenshots and screen recording, and hides the app preview in recent apps"
            onClick={() => onUpdate((s) => ({ ...s, blockScreenshots: !s.blockScreenshots }))}
            trailing={
              <VishSwitch
                checked={settings.blockScreenshots}
                onChange={(v) => onUpdate((s) => ({ ...s, blockScreenshots: v }))}
              />
            }
          />
          <GroupedIconRow
            icon="KEYBOARD"
            title="Incognito keyboard"
            subtitle="Asks your keyboard not to learn what you type in Incognito Mode"
            onClick={() => onUpdate((s) => ({ ...s, incognitoKeyboard: !s.incognitoKeyboard }))}
            trailing={
              <VishSwitch
                checked={settings.incognitoKeyboard}
                onChange={(v) => onUpdate((s) => ({ ...s, incognitoKeyboard: v }))}
              />
            }
          />
          <GroupedIconRow
            icon="CLIPBOARD_OFF"
            title="Auto-clear clipboard"
            subtitle={clipLabel}
            onClick={() => setShowClipboardModal(true)}
          />
          <GroupedIconRow
            icon="TRASH"
            title="Clear data on exit"
            subtitle="Deletes the selected data when you close the app"
            onClick={() =>
              onUpdate((s) => {
                const next = !(s.clearOnExitCache || s.clearOnExitCookies);
                return { ...s, clearOnExitCache: next, clearOnExitCookies: next };
              })
            }
            trailing={
              <VishSwitch
                checked={clearOnExitActive}
                onChange={(v) =>
                  onUpdate((s) => ({ ...s, clearOnExitCache: v, clearOnExitCookies: v }))
                }
              />
            }
          />
        </SettingsSection>

        <SettingsSection label="Autofill">
          <GroupedIconRow
            icon="AUTOFILL"
            title="Autofill"
            subtitle="Lets your autofill service fill in and save passwords, addresses and payment details on websites. Not used in Incognito Mode"
            onClick={() => onUpdate((s) => ({ ...s, autofillEnabled: !s.autofillEnabled }))}
            trailing={
              <VishSwitch
                checked={settings.autofillEnabled}
                onChange={(v) => onUpdate((s) => ({ ...s, autofillEnabled: v }))}
              />
            }
          />
          <GroupedIconRow
            icon="AUTOFILL_SERVICE"
            title="Autofill service"
            subtitle={autofillLabel}
            onClick={() => setShowAutofillModal(true)}
          />
        </SettingsSection>

        <SettingsSection label="History">
          <GroupedIconRow
            icon="HISTORY"
            title="History"
            subtitle="View and manage browsing and search history"
            onClick={() => onNavigate(BrowserRoute.LIBRARY_HISTORY)}
          />
          <GroupedIconRow
            icon="TRASH"
            title="Delete browsing data"
            subtitle="Clear history, cookies, cached files and more"
            onClick={() => {
              if (onOpenClearData) onOpenClearData();
              else setShowClearFallback(true);
            }}
          />
        </SettingsSection>

        <SettingsSection label="Additional controls">
          <SettingsRow
            icon="SETTINGS"
            title="Site configuration"
            subtitle={`${siteCount} custom site override(s)`}
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_SITE_CONFIG)}
          />
          <SettingsRow
            icon="LOCK"
            title="Password manager"
            subtitle={`${credentialCount} saved credential(s)`}
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_PASSWORDS)}
          />
          <SettingsToggleRow
            icon="GLOBE"
            title="Disable WebRTC"
            subtitle="Disable RTCPeerConnection to reduce IP leaks"
            checked={settings.disableWebrtc}
            onChange={(v) => onUpdate((s) => ({ ...s, disableWebrtc: v }))}
          />
          <SettingsToggleRow
            icon="EYE_OFF"
            title="Do not sell or share data"
            subtitle="Send Sec-GPC: 1 privacy header"
            checked={settings.doNotSellGpc}
            onChange={(v) => onUpdate((s) => ({ ...s, doNotSellGpc: v }))}
          />
          <SettingsToggleRow
            icon="CODE"
            title="JavaScript"
            subtitle="Enable JavaScript in webpages"
            checked={settings.javascriptEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, javascriptEnabled: v }))}
          />
          <SettingsToggleRow
            icon="RELOAD"
            title="Restore tabs on startup"
            subtitle="Restore open normal tabs next time you launch Breeze Browser"
            checked={settings.startupBehavior === StartupBehavior.RESTORE_TABS}
            onChange={(v) =>
              onUpdate((s) => ({
                ...s,
                startupBehavior: v ? StartupBehavior.RESTORE_TABS : StartupBehavior.DONT_RESTORE,
              }))
            }
          />
        </SettingsSection>
      </div>

      {showDnsModal && (
        <ModalDialog
          title="Secure DNS"
          onDismiss={() => setShowDnsModal(false)}
          footer={
            <button type="button" onClick={() => setShowDnsModal(false)} className="px-3 py-1.5 cursor-pointer" style={{ color: 'var(--vish-primary)' }}>
              Close
            </button>
          }
        >
          {SECURE_DNS_OPTIONS.map((opt) => (
            <label key={opt.key} className="flex items-center gap-3 py-2.5 cursor-pointer">
              <input
                type="radio"
                checked={settings.secureDnsMode === opt.key}
                onChange={() => {
                  onUpdate((s) => ({ ...s, secureDnsMode: opt.key }));
                  setShowDnsModal(false);
                }}
                className="accent-[var(--vish-primary)]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </ModalDialog>
      )}

      {showClipboardModal && (
        <ModalDialog
          title="Auto-clear clipboard"
          onDismiss={() => setShowClipboardModal(false)}
          footer={
            <button type="button" onClick={() => setShowClipboardModal(false)} className="px-3 py-1.5 cursor-pointer" style={{ color: 'var(--vish-primary)' }}>
              Close
            </button>
          }
        >
          {CLIPBOARD_OPTIONS.map((opt) => (
            <label key={opt.sec} className="flex items-center gap-3 py-2.5 cursor-pointer">
              <input
                type="radio"
                checked={settings.autoClearClipboardSec === opt.sec}
                onChange={() => {
                  onUpdate((s) => ({ ...s, autoClearClipboardSec: opt.sec }));
                  setShowClipboardModal(false);
                }}
                className="accent-[var(--vish-primary)]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </ModalDialog>
      )}

      {showAutofillModal && (
        <ModalDialog
          title="Autofill service"
          onDismiss={() => setShowAutofillModal(false)}
          footer={
            <button type="button" onClick={() => setShowAutofillModal(false)} className="px-3 py-1.5 cursor-pointer" style={{ color: 'var(--vish-primary)' }}>
              Close
            </button>
          }
        >
          {AUTOFILL_SERVICE_OPTIONS.map((opt) => (
            <label key={opt.key} className="flex items-center gap-3 py-2.5 cursor-pointer">
              <input
                type="radio"
                checked={settings.autofillService === opt.key}
                onChange={() => {
                  onUpdate((s) => ({ ...s, autofillService: opt.key }));
                  setShowAutofillModal(false);
                }}
                className="accent-[var(--vish-primary)]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </ModalDialog>
      )}

      {showClearFallback && (
        <ModalDialog
          title="Clear data"
          onDismiss={() => setShowClearFallback(false)}
          footer={
            <>
              <button type="button" onClick={() => setShowClearFallback(false)} className="px-3 py-1.5 cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  onClearData(cCache, cForm, cStorage, cCookies);
                  setShowClearFallback(false);
                }}
                className="px-3 py-1.5 font-medium cursor-pointer"
                style={{ color: 'var(--vish-primary)' }}
              >
                OK
              </button>
            </>
          }
        >
          <div className="flex flex-col divide-y" style={{ borderColor: 'var(--breeze-divider)' }}>
            <SettingsToggleRow title="Cache" checked={cCache} onChange={setCCache} />
            <SettingsToggleRow title="Form data" checked={cForm} onChange={setCForm} />
            <SettingsToggleRow title="Web storage" checked={cStorage} onChange={setCStorage} />
            <SettingsToggleRow title="Cookies (Login status)" checked={cCookies} onChange={setCCookies} />
          </div>
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

export const SettingsAdvancedScreen: React.FC<{
  settings: VishSettingsState;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onNavigate: (r: BrowserRoute) => void;
  onBack: () => void;
}> = ({ settings, onUpdate, onNavigate, onBack }) => {
  const [showSslWarning, setShowSslWarning] = useState(false);

  return (
    <SettingsScaffold title="Advanced" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsSection label="Web engine">
          <SettingsToggleRow
            icon="SEARCH"
            title="Enable force zoom"
            subtitle="Allow pinch zoom on all pages"
            checked={settings.forceZoom}
            onChange={(v) => onUpdate((s) => ({ ...s, forceZoom: v }))}
          />
          <SettingsToggleRow
            icon="CODE"
            title="Enable webpage debugging"
            subtitle="Allow DevTools inspection for loaded pages"
            checked={settings.webpageDebugging}
            onChange={(v) => onUpdate((s) => ({ ...s, webpageDebugging: v }))}
          />
          <SettingsToggleRow
            icon="EXTERNAL"
            title="Disable Custom Tabs"
            subtitle="Skip redirect page when opening external links"
            checked={settings.disableCustomTabs}
            onChange={(v) => onUpdate((s) => ({ ...s, disableCustomTabs: v }))}
          />
          <SettingsToggleRow
            icon="SHIELD_ALERT"
            title="Ignore SSL certificate warnings"
            subtitle="Ignoring SSL certificate warnings may make connections insecure"
            checked={settings.ignoreSslWarnings}
            onChange={(v) => {
              if (v) setShowSslWarning(true);
              else onUpdate((s) => ({ ...s, ignoreSslWarnings: false }));
            }}
          />
          <SettingsToggleRow
            icon="GRABBER"
            title="Show sniffer button automatically"
            subtitle="Display detected media icon when video/audio streams load"
            checked={settings.showSnifferButtonAuto}
            onChange={(v) => onUpdate((s) => ({ ...s, showSnifferButtonAuto: v }))}
          />
        </SettingsSection>

        <SettingsSection label="Extensions">
          <SettingsRow
            icon="CODE"
            title="Scripts"
            subtitle="Manage injected JavaScript user scripts"
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_SCRIPTS)}
          />
        </SettingsSection>
      </div>

      {showSslWarning && (
        <ModalDialog
          title="Security warning"
          onDismiss={() => setShowSslWarning(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => {
                  onUpdate((s) => ({ ...s, ignoreSslWarnings: true }));
                  setShowSslWarning(false);
                }}
                className="px-3 py-1.5 cursor-pointer"
              >
                Allow prompt
              </button>
              <button
                type="button"
                onClick={() => setShowSslWarning(false)}
                className="px-3 py-1.5 font-medium cursor-pointer"
                style={{ color: 'var(--vish-primary)' }}
              >
                Keep secure
              </button>
            </>
          }
        >
          Ignoring SSL certificate warnings can expose your browsing to attackers. Keep this disabled unless debugging local development servers.
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

export const SettingsScriptsScreen: React.FC<{
  scripts: UserScriptEntry[];
  onAddScript: (name: string, match: string, code: string) => void;
  onToggleScript: (id: string) => void;
  onDeleteScript: (id: string) => void;
  onBack: () => void;
}> = ({ scripts, onAddScript, onToggleScript, onDeleteScript, onBack }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [match, setMatch] = useState('*');
  const [code, setCode] = useState('');

  return (
    <SettingsScaffold
      title="Scripts"
      onBack={onBack}
      trailing={
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="px-3 py-2 text-[13px] font-semibold cursor-pointer"
        >
          NEW
        </button>
      }
    >
      {scripts.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[18px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
          ¯\_(ツ)_/¯
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2">
          <SettingsSection label="Installed scripts">
            {scripts.map((sc) => (
              <div key={sc.id} className="px-4 py-3.5 flex items-center gap-3.5">
                <SettingsIconBadge icon="CODE" size={18} active={sc.enabled} />
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-medium truncate">{sc.name}</div>
                  <div className="text-[12px] truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                    Match: {sc.matchPattern}
                  </div>
                </div>
                <VishSwitch checked={sc.enabled} onChange={() => onToggleScript(sc.id)} ariaLabel={sc.name} />
                <button
                  type="button"
                  onClick={() => onDeleteScript(sc.id)}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
                >
                  <VishIcon type="CLOSE" size={15} />
                </button>
              </div>
            ))}
          </SettingsSection>
        </div>
      )}

      {showAdd && (
        <ModalDialog
          title="New script"
          onDismiss={() => setShowAdd(false)}
          footer={
            <>
              <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={!name.trim() || !code.trim()}
                onClick={() => {
                  onAddScript(name.trim(), match.trim(), code);
                  setName('');
                  setMatch('*');
                  setCode('');
                  setShowAdd(false);
                }}
                className="px-3 py-1.5 font-medium cursor-pointer disabled:opacity-40"
                style={{ color: 'var(--vish-primary)' }}
              >
                Save
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="px-3 py-2 rounded-lg border bg-transparent outline-none" style={{ borderColor: 'var(--vish-outline)' }} />
            <input value={match} onChange={(e) => setMatch(e.target.value)} placeholder="Match (* or domain)" className="px-3 py-2 rounded-lg border bg-transparent outline-none" style={{ borderColor: 'var(--vish-outline)' }} />
            <textarea value={code} onChange={(e) => setCode(e.target.value)} placeholder="JavaScript" className="h-24 p-3 rounded-lg border bg-transparent outline-none font-mono text-[12px]" style={{ borderColor: 'var(--vish-outline)' }} />
          </div>
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

export const SettingsToolbarsScreen: React.FC<{
  settings: VishSettingsState;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({ settings, onUpdate, onBack }) => {
  const [modal, setModal] = useState<'mode' | 'url' | 'orient' | null>(null);

  return (
    <SettingsScaffold title="Toolbar settings" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsCard className="p-4">
          <ReferenceSearchBarPreview
            searchEngine={settings.searchEngine}
            toolbarMode={settings.toolbarUiMode}
          />
        </SettingsCard>
        <SettingsSection label="Layout & Behavior">
          <SettingsRow
            icon="TOOLBARS"
            title="Toolbar UI mode"
            subtitle={TOOLBAR_UI_MODE_LABELS[settings.toolbarUiMode]}
            showChevron
            onClick={() => setModal('mode')}
          />
          <SettingsToggleRow
            icon="ARROW_DOWN"
            title="Auto-hide toolbars"
            subtitle={settings.autoHideToolbars ? 'Hide on scroll' : 'Always show'}
            checked={settings.autoHideToolbars}
            onChange={(v) => onUpdate((s) => ({ ...s, autoHideToolbars: v }))}
          />
          <SettingsToggleRow
            icon="TAB_PLUS"
            title="Enable tab bar"
            subtitle="Show horizontal tab strip across the top"
            checked={settings.enableTabBar}
            onChange={(v) => onUpdate((s) => ({ ...s, enableTabBar: v }))}
          />
          <SettingsRow
            icon="LINK"
            title="URL field content"
            subtitle={URL_FIELD_CONTENT_LABELS[settings.urlFieldContent]}
            showChevron
            onClick={() => setModal('url')}
          />
          <SettingsRow
            icon="DESKTOP"
            title="Orientation"
            subtitle={ORIENTATION_MODE_LABELS[settings.orientationMode]}
            showChevron
            onClick={() => setModal('orient')}
          />
          <SettingsToggleRow
            icon="PALETTE"
            title="Color mode"
            subtitle="Auto-adjust color of toolbars"
            checked={settings.toolbarColorMode}
            onChange={(v) => onUpdate((s) => ({ ...s, toolbarColorMode: v }))}
          />
        </SettingsSection>
      </div>

      {modal === 'mode' && (
        <ModalDialog title="Toolbar UI mode" onDismiss={() => setModal(null)}>
          {Object.values(ToolbarUiMode).map((m) => (
            <label key={m} className="flex items-center gap-3 py-2.5 cursor-pointer">
              <input
                type="radio"
                checked={settings.toolbarUiMode === m}
                onChange={() => {
                  onUpdate((s) => ({ ...s, toolbarUiMode: m }));
                  setModal(null);
                }}
              />
              <span>{TOOLBAR_UI_MODE_LABELS[m]}</span>
            </label>
          ))}
        </ModalDialog>
      )}

      {modal === 'url' && (
        <ModalDialog title="URL field content" onDismiss={() => setModal(null)}>
          {Object.values(UrlFieldContent).map((u) => (
            <label key={u} className="flex items-center gap-3 py-2.5 cursor-pointer">
              <input
                type="radio"
                checked={settings.urlFieldContent === u}
                onChange={() => {
                  onUpdate((s) => ({ ...s, urlFieldContent: u }));
                  setModal(null);
                }}
              />
              <span>{URL_FIELD_CONTENT_LABELS[u]}</span>
            </label>
          ))}
        </ModalDialog>
      )}

      {modal === 'orient' && (
        <ModalDialog title="Orientation" onDismiss={() => setModal(null)}>
          {Object.values(OrientationMode).map((o) => (
            <label key={o} className="flex items-center gap-3 py-2.5 cursor-pointer">
              <input
                type="radio"
                checked={settings.orientationMode === o}
                onChange={() => {
                  onUpdate((s) => ({ ...s, orientationMode: o }));
                  setModal(null);
                }}
              />
              <span>{ORIENTATION_MODE_LABELS[o]}</span>
            </label>
          ))}
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

export const SettingsNightModeScreen: React.FC<{
  settings: VishSettingsState;
  onSetThemeMode: (mode: ThemeMode) => void;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({ settings, onSetThemeMode, onUpdate, onBack }) => (
  <SettingsScaffold title="Night mode" onBack={onBack}>
    <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
      <SettingsSection label="Appearance">
        {Object.values(ThemeMode).map((m) => (
          <label
            key={m}
            className="flex items-center gap-3.5 px-4 py-3.5 cursor-pointer vish-row-interactive"
          >
            <input
              type="radio"
              checked={settings.themeMode === m}
              onChange={() => onSetThemeMode(m)}
            />
            <SettingsIconBadge
              icon={m === ThemeMode.DARK ? 'NIGHT' : m === ThemeMode.LIGHT ? 'DAY' : 'SETTINGS'}
              size={18}
              active={settings.themeMode === m}
            />
            <span className="text-[15px] font-medium">{THEME_MODE_LABELS[m]}</span>
          </label>
        ))}
      </SettingsSection>
      <SettingsSection label="Webpages">
        <SettingsToggleRow
          icon="NIGHT"
          title="Force dark operation for web contents"
          subtitle="When enabled, webpages will be darkened when supported"
          checked={settings.forceDarkWeb}
          onChange={(v) => onUpdate((s) => ({ ...s, forceDarkWeb: v }))}
        />
      </SettingsSection>
    </div>
  </SettingsScaffold>
);

export const SettingsUserAgentScreen: React.FC<{
  settings: VishSettingsState;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({ settings, onUpdate, onBack }) => (
  <SettingsScaffold title="User-agent" onBack={onBack}>
    <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2">
      <SettingsSection label="Browser identity">
        {USER_AGENT_PRESETS.map((ua) => (
          <label
            key={ua.wire}
            className="flex items-center gap-3.5 px-4 py-3.5 cursor-pointer vish-row-interactive"
          >
            <input
              type="radio"
              checked={settings.userAgentPreset === ua.wire}
              onChange={() => onUpdate((s) => ({ ...s, userAgentPreset: ua.wire }))}
            />
            <SettingsIconBadge
              icon={ua.wire.includes('windows') || ua.wire.includes('mac') ? 'DESKTOP' : 'USER_AGENT'}
              size={18}
              active={settings.userAgentPreset === ua.wire}
            />
            <span className="text-[15px] font-medium">{ua.label}</span>
          </label>
        ))}
      </SettingsSection>
    </div>
  </SettingsScaffold>
);

const HomepageOptionPills = <T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) => (
  <div className="flex flex-wrap gap-1.5">
    {options.map((opt) => {
      const active = opt.id === value;
      return (
        <button
          key={String(opt.id)}
          type="button"
          onClick={() => onChange(opt.id)}
          className="px-3 py-1.5 rounded-full text-[12.5px] font-semibold border cursor-pointer transition-all active:scale-95 whitespace-nowrap"
          style={{
            backgroundColor: active ? 'var(--vish-primary)' : 'var(--breeze-subtle-fill)',
            borderColor: active ? 'var(--vish-primary)' : 'var(--breeze-border)',
            color: active ? 'var(--vish-on-primary)' : 'var(--vish-on-surface-variant)',
          }}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

const HomepageControlGroup: React.FC<{
  icon: VishIconType;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ icon, title, subtitle, children }) => (
  <div className="px-4 py-3.5 flex flex-col gap-3">
    <div className="flex items-center gap-3.5">
      <SettingsIconBadge icon={icon} />
      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-medium leading-snug" style={{ color: 'var(--vish-on-surface)' }}>
          {title}
        </div>
        {subtitle && (
          <div className="text-[12.5px] leading-snug mt-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
    <div className="pl-[54px]">{children}</div>
  </div>
);

export const SettingsHomepageScreen: React.FC<{
  settings: VishSettingsState;
  bgImage: string;
  recentHistory?: HistoryEntry[];
  onSetWallpaper: (dataUrl: string) => void;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({ settings, bgImage, recentHistory = [], onSetWallpaper, onUpdate, onBack }) => {
  const [tab, setTab] = useState<'brand' | 'search' | 'backdrop' | 'shortcuts' | 'favorites' | 'layout'>('brand');
  const [previewIncognito, setPreviewIncognito] = useState(false);
  const hp = settings.homepage;

  const tabs: Array<{ id: typeof tab; label: string; icon: VishIconType }> = [
    { id: 'brand', label: 'Brand', icon: 'PALETTE' },
    { id: 'search', label: 'Search', icon: 'SEARCH' },
    { id: 'backdrop', label: 'Backdrop', icon: 'IMAGES' },
    { id: 'shortcuts', label: 'Shortcuts', icon: 'TOOLS' },
    { id: 'favorites', label: 'Favorites', icon: 'BOOKMARKS' },
    { id: 'layout', label: 'Layout', icon: 'CUSTOMIZE' },
  ];

  const previewDark =
    settings.themeMode === ThemeMode.DARK
      ? true
      : settings.themeMode === ThemeMode.LIGHT
        ? false
        : window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;

  const presets: Array<{ key: string; label: string; color: string; ring?: string }> = [
    { key: 'amoled_auto', label: 'Auto AMOLED', color: previewDark ? '#000000' : '#ffffff', ring: 'var(--breeze-accent-border)' },
    { key: 'amoled', label: 'AMOLED', color: '#000000' },
    { key: 'pure_white', label: 'Pure White', color: '#ffffff' },
    { key: 'midnight_slate', label: 'Midnight', color: '#0f172a' },
    { key: 'oceanic', label: 'Oceanic', color: '#0b2d42' },
    { key: 'deep_indigo', label: 'Indigo', color: '#1e1b4b' },
    { key: 'warm_amber', label: 'Amber', color: '#26180f' },
  ];

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewIncognito(false);
        onSetWallpaper(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetHomepage = () => {
    setPreviewIncognito(false);
    onSetWallpaper('');
    onUpdate((s) => ({ ...s, homepage: defaultHomepageCustomization() }));
  };

  const toggleShortcut = (id: BreezeShortcutId) => {
    onUpdate((s) => {
      const current: BreezeShortcutId[] = Array.isArray(s.homepage.visibleShortcuts)
        ? s.homepage.visibleShortcuts
        : (['downloads', 'history', 'settings', 'bookmarks', 'incognito'] as BreezeShortcutId[]);
      const exists = current.includes(id);
      if (exists && current.length <= 1) return s;
      const next = exists
        ? current.filter((item) => item !== id)
        : ALL_BREEZE_SHORTCUTS.map((x) => x.id).filter((x) => x === id || current.includes(x));
      return { ...s, homepage: { ...s.homepage, visibleShortcuts: next } };
    });
  };

  const shortcutIconMap: Record<BreezeShortcutId, VishIconType> = {
    downloads: 'DOWNLOADS',
    history: 'HISTORY',
    settings: 'SETTINGS',
    bookmarks: 'BOOKMARKS',
    video_player: 'VIDEO',
    incognito: 'INCOGNITO',
  };

  const activeRadius =
    hp.searchCornerRadiusPct >= 90
      ? 100
      : hp.searchCornerRadiusPct >= 40
        ? 50
        : hp.searchCornerRadiusPct > 0
          ? 25
          : 0;

  const activeShortcutLayout = hp.shortcutLayout ?? 'round';
  const activeFavoritesLayout = hp.favoritesLayout ?? 'squircle';
  const visibleShortcuts = hp.visibleShortcuts ?? ['downloads', 'history', 'settings', 'bookmarks', 'incognito'];

  return (
    <SettingsScaffold
      title="Homepage"
      onBack={onBack}
      trailing={
        <button
          type="button"
          onClick={resetHomepage}
          className="px-3 py-1.5 mr-1 rounded-full text-[12.5px] font-semibold cursor-pointer transition-all active:scale-95 border"
          style={{
            backgroundColor: 'var(--vish-surface)',
            borderColor: 'var(--breeze-border)',
            color: 'var(--vish-primary)',
          }}
        >
          Reset
        </button>
      }
    >
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Pinned Live Preview Card */}
        <div className="px-3.5 pt-2 pb-3 shrink-0">
          <div
            className="relative w-full h-[228px] sm:h-[252px] rounded-[24px] border overflow-hidden"
            style={{ borderColor: 'var(--breeze-border)' }}
          >
            <HomepageCanvas
              customization={hp}
              speedDial={settings.speedDial}
              recentHistory={recentHistory}
              isIncognito={previewIncognito}
              darkTheme={previewDark}
              searchEngine={settings.searchEngine}
              bgImage={bgImage}
              onSearchClick={() => {}}
              onToggleTheme={() =>
                onUpdate((s) => ({
                  ...s,
                  themeMode: previewDark ? ThemeMode.LIGHT : ThemeMode.DARK,
                  nightMode: !previewDark,
                }))
              }
              onToggleIncognito={() => setPreviewIncognito((v) => !v)}
              compact
            />
            <div className="absolute bottom-3 right-3 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewIncognito((v) => !v)}
                className="h-8 px-3 rounded-full text-[12px] font-semibold border cursor-pointer transition-all active:scale-95 inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: previewIncognito ? 'rgba(168, 85, 247, 0.28)' : 'rgba(15, 23, 42, 0.62)',
                  borderColor: previewIncognito ? 'rgba(192, 132, 252, 0.55)' : 'rgba(255, 255, 255, 0.18)',
                  color: previewIncognito ? '#f3e8ff' : '#f1f5f9',
                  backdropFilter: 'blur(8px)',
                }}
              >
                <VishIcon type="INCOGNITO" size={14} color="currentColor" />
                {previewIncognito ? 'Incognito' : 'Normal'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdate((s) => ({
                    ...s,
                    themeMode: previewDark ? ThemeMode.LIGHT : ThemeMode.DARK,
                    nightMode: !previewDark,
                  }))
                }
                aria-label="Toggle preview theme"
                className="h-8 px-3 rounded-full text-[12px] font-semibold border cursor-pointer transition-all active:scale-95 inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.62)',
                  borderColor: 'rgba(255, 255, 255, 0.18)',
                  color: '#f1f5f9',
                  backdropFilter: 'blur(8px)',
                }}
              >
                <VishIcon type={previewDark ? 'NIGHT' : 'DAY'} size={14} color="currentColor" />
                {previewDark ? 'Dark' : 'Light'}
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Category Pill Tabs */}
        <div className="px-3.5 pb-2.5 shrink-0 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="px-3.5 py-2 rounded-full text-[12.5px] font-semibold border shrink-0 cursor-pointer transition-all active:scale-95 inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: active ? 'var(--vish-primary)' : 'var(--vish-surface)',
                  borderColor: active ? 'var(--vish-primary)' : 'var(--breeze-border)',
                  color: active ? 'var(--vish-on-primary)' : 'var(--vish-on-surface-variant)',
                }}
              >
                <VishIcon type={item.icon} size={14} color="currentColor" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Data Saver-style Settings Sections */}
        <div className="flex-1 min-h-0 overflow-y-auto vish-scroll px-3.5 pb-8 pt-1 flex flex-col gap-4">
          {tab === 'brand' && (
            <SettingsSection label="Brand Identity">
              <SettingsToggleRow
                icon="PALETTE"
                title="App icon"
                subtitle="Show the Breeze mark above the search bar"
                checked={hp.logoVisible}
                onChange={(next) =>
                  onUpdate((s) => ({ ...s, homepage: { ...s.homepage, logoVisible: next } }))
                }
              />
              <HomepageControlGroup
                icon="TEXT_SIZE"
                title="Icon size"
                subtitle={`Current height: ${hp.logoHeightPx}px`}
              >
                <HomepageOptionPills
                  options={[56, 66, 78, 90, 102].map((n) => ({ id: n, label: `${n}px` }))}
                  value={[56, 66, 78, 90, 102].includes(hp.logoHeightPx) ? hp.logoHeightPx : 78}
                  onChange={(size) =>
                    onUpdate((s) => ({
                      ...s,
                      homepage: { ...s.homepage, logoVisible: true, logoHeightPx: size },
                    }))
                  }
                />
              </HomepageControlGroup>
              <SettingsToggleRow
                icon="INFO"
                title="Wordmark"
                subtitle="Display the BREEZE title beneath the icon"
                checked={hp.showWordmark}
                onChange={(next) =>
                  onUpdate((s) => ({ ...s, homepage: { ...s.homepage, showWordmark: next } }))
                }
              />
              <HomepageControlGroup
                icon="CUSTOMIZE"
                title="Wordmark style"
                subtitle="Choose between signature gradient or minimal monochrome"
              >
                <HomepageOptionPills
                  options={[
                    { id: 'gradient', label: 'Gradient' },
                    { id: 'monochrome', label: 'Minimal' },
                  ]}
                  value={hp.wordmarkStyle === 'monochrome' ? 'monochrome' : 'gradient'}
                  onChange={(style) =>
                    onUpdate((s) => ({
                      ...s,
                      homepage: { ...s.homepage, showWordmark: true, wordmarkStyle: style },
                    }))
                  }
                />
              </HomepageControlGroup>
            </SettingsSection>
          )}

          {tab === 'search' && (
            <>
              <SettingsSection label="Visibility & Input">
                <SettingsToggleRow
                  icon="SEARCH"
                  title="Show search bar"
                  subtitle="Display the central search field on the homepage"
                  checked={hp.showSearchPart}
                  onChange={(next) =>
                    onUpdate((s) => ({ ...s, homepage: { ...s.homepage, showSearchPart: next } }))
                  }
                />
                <SettingsToggleRow
                  icon="GLOBE"
                  title="Search engine icon"
                  subtitle="Show the active engine badge inside the bar"
                  checked={hp.showEngineButton}
                  onChange={(next) =>
                    onUpdate((s) => ({
                      ...s,
                      homepage: { ...s.homepage, showSearchPart: true, showEngineButton: next },
                    }))
                  }
                />
                <HomepageControlGroup
                  icon="KEYBOARD"
                  title="Typing mode"
                  subtitle="Type directly on the home screen or jump to the omnibox"
                >
                  <HomepageOptionPills
                    options={[
                      { id: 'inline', label: 'Inline' },
                      { id: 'omnibox', label: 'Omnibox' },
                    ]}
                    value={hp.inlineSearchInput ? 'inline' : 'omnibox'}
                    onChange={(mode) =>
                      onUpdate((s) => ({
                        ...s,
                        homepage: {
                          ...s.homepage,
                          showSearchPart: true,
                          inlineSearchInput: mode === 'inline',
                        },
                      }))
                    }
                  />
                </HomepageControlGroup>
              </SettingsSection>

              <SettingsSection label="Shape & Surface">
                <HomepageControlGroup icon="CUSTOMIZE" title="Corner shape">
                  <HomepageOptionPills
                    options={[
                      { id: 100, label: 'Pill' },
                      { id: 50, label: 'Rounded' },
                      { id: 25, label: 'Soft' },
                      { id: 0, label: 'Square' },
                    ]}
                    value={activeRadius}
                    onChange={(pct) =>
                      onUpdate((s) => ({
                        ...s,
                        homepage: { ...s.homepage, showSearchPart: true, searchCornerRadiusPct: pct },
                      }))
                    }
                  />
                </HomepageControlGroup>
                <HomepageControlGroup icon="EYE" title="Fill opacity">
                  <HomepageOptionPills
                    options={[0, 6, 14, 24].map((n) => ({ id: n, label: `${n}%` }))}
                    value={[0, 6, 14, 24].includes(hp.searchOpacityPct) ? hp.searchOpacityPct : 6}
                    onChange={(pct) =>
                      onUpdate((s) => ({
                        ...s,
                        homepage: { ...s.homepage, showSearchPart: true, searchOpacityPct: pct },
                      }))
                    }
                  />
                </HomepageControlGroup>
                <HomepageControlGroup icon="TOOLBARS" title="Border width">
                  <HomepageOptionPills
                    options={[0, 1, 2, 3].map((n) => ({ id: n, label: `${n}px` }))}
                    value={[0, 1, 2, 3].includes(hp.searchBorderWidthPx) ? hp.searchBorderWidthPx : 1}
                    onChange={(w) =>
                      onUpdate((s) => ({
                        ...s,
                        homepage: {
                          ...s.homepage,
                          showSearchPart: true,
                          searchBorderWidthPx: w,
                          searchBorderOpacityPct:
                            w > 0 && s.homepage.searchBorderOpacityPct === 0
                              ? 18
                              : s.homepage.searchBorderOpacityPct,
                        },
                      }))
                    }
                  />
                </HomepageControlGroup>
                <HomepageControlGroup icon="PALETTE" title="Border opacity">
                  <HomepageOptionPills
                    options={[0, 14, 32, 55].map((n) => ({ id: n, label: `${n}%` }))}
                    value={[0, 14, 32, 55].includes(hp.searchBorderOpacityPct) ? hp.searchBorderOpacityPct : 14}
                    onChange={(pct) =>
                      onUpdate((s) => ({
                        ...s,
                        homepage: {
                          ...s.homepage,
                          showSearchPart: true,
                          searchBorderOpacityPct: pct,
                          searchBorderWidthPx:
                            pct > 0 && s.homepage.searchBorderWidthPx === 0
                              ? 1
                              : s.homepage.searchBorderWidthPx,
                        },
                      }))
                    }
                  />
                </HomepageControlGroup>
              </SettingsSection>
            </>
          )}

          {tab === 'backdrop' && (
            <>
              <SettingsSection label="Surface Presets">
                <div className="p-4 grid grid-cols-4 gap-3">
                  {presets.map((p) => {
                    const selected = !bgImage && hp.backgroundPreset === p.key;
                    const isLightSwatch = p.color === '#ffffff';
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => {
                          setPreviewIncognito(false);
                          if (bgImage) onSetWallpaper('');
                          onUpdate((s) => ({ ...s, homepage: { ...s.homepage, backgroundPreset: p.key } }));
                        }}
                        className="flex flex-col items-center gap-1.5 py-2 px-1 rounded-[16px] border cursor-pointer transition-all active:scale-95"
                        style={{
                          backgroundColor: selected ? 'var(--vish-primary-soft)' : 'transparent',
                          borderColor: selected ? 'var(--vish-primary)' : 'transparent',
                        }}
                      >
                        <span
                          className="relative w-11 h-11 rounded-full border-2 flex items-center justify-center transition-transform"
                          style={{
                            backgroundColor: p.color,
                            borderColor: selected ? 'var(--vish-primary)' : p.ring ?? 'rgba(128,128,128,0.35)',
                            transform: selected ? 'scale(1.06)' : 'scale(1)',
                          }}
                        >
                          {selected && (
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                              <path
                                d="M3.2 8.2L6.5 11.5L12.8 4.8"
                                stroke={isLightSwatch ? '#0f172a' : '#ffffff'}
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                        </span>
                        <span
                          className="text-[11px] font-medium text-center leading-tight"
                          style={{ color: selected ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)' }}
                        >
                          {p.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </SettingsSection>

              <SettingsSection label="Custom Wallpaper">
                <label className="w-full px-4 py-3.5 flex items-center gap-3.5 cursor-pointer vish-row-interactive">
                  <SettingsIconBadge icon="IMAGE_PLUS" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[15px] font-medium leading-snug" style={{ color: 'var(--vish-on-surface)' }}>
                      {bgImage ? 'Replace wallpaper' : 'Upload custom image'}
                    </div>
                    <div className="text-[12.5px] leading-snug mt-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                      {bgImage ? 'Custom image is currently active' : 'Pick a photo from your device'}
                    </div>
                  </div>
                  <VishIcon type="CHEVRON_RIGHT" size={18} color="var(--vish-on-surface-variant)" />
                  <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
                </label>
                {bgImage && (
                  <SettingsRow
                    icon="TRASH"
                    title="Remove wallpaper"
                    subtitle="Switch back to the selected surface preset"
                    onClick={() => onSetWallpaper('')}
                    trailing={
                      <span
                        className="px-2.5 py-1 rounded-full text-[11.5px] font-semibold"
                        style={{ backgroundColor: 'var(--breeze-subtle-fill)', color: 'var(--vish-on-surface-variant)' }}
                      >
                        Clear
                      </span>
                    }
                  />
                )}
              </SettingsSection>
            </>
          )}

          {tab === 'shortcuts' && (
            <>
              <SettingsSection label="Appearance">
                <SettingsToggleRow
                  icon="TOOLS"
                  title="Show shortcuts"
                  subtitle="Display quick-action buttons below the search bar"
                  checked={hp.showShortcuts}
                  onChange={(next) =>
                    onUpdate((s) => ({ ...s, homepage: { ...s.homepage, showShortcuts: next } }))
                  }
                />
                <HomepageControlGroup icon="CUSTOMIZE" title="Shape layout">
                  <HomepageOptionPills
                    options={[
                      { id: 'round', label: 'Round' },
                      { id: 'material_dynamic', label: 'Material Dynamic' },
                      { id: 'squircle', label: 'Squircle' },
                      { id: 'pill', label: 'Pill' },
                      { id: 'flat', label: 'Minimal' },
                    ]}
                    value={activeShortcutLayout}
                    onChange={(layout) =>
                      onUpdate((s) => ({
                        ...s,
                        homepage: { ...s.homepage, showShortcuts: true, shortcutLayout: layout },
                      }))
                    }
                  />
                </HomepageControlGroup>
                <HomepageControlGroup icon="TEXT_SIZE" title="Labels">
                  <HomepageOptionPills
                    options={[
                      { id: 'icon_label', label: 'Icon + Label' },
                      { id: 'icon_only', label: 'Icons Only' },
                    ]}
                    value={hp.shortcutStyle === 'icon_only' ? 'icon_only' : 'icon_label'}
                    onChange={(style) =>
                      onUpdate((s) => ({
                        ...s,
                        homepage: { ...s.homepage, showShortcuts: true, shortcutStyle: style },
                      }))
                    }
                  />
                </HomepageControlGroup>
                <HomepageControlGroup icon="IMAGES" title="Icon size">
                  <HomepageOptionPills
                    options={[18, 21, 24, 27].map((n) => ({ id: n, label: `${n}px` }))}
                    value={[18, 21, 24, 27].includes(hp.shortcutSizePx) ? hp.shortcutSizePx : 21}
                    onChange={(size) =>
                      onUpdate((s) => ({
                        ...s,
                        homepage: { ...s.homepage, showShortcuts: true, shortcutSizePx: size },
                      }))
                    }
                  />
                </HomepageControlGroup>
              </SettingsSection>

              <SettingsSection label="Visible Shortcuts">
                {ALL_BREEZE_SHORTCUTS.map((sc) => {
                  const active = visibleShortcuts.includes(sc.id);
                  const isLastActive = active && visibleShortcuts.length <= 1;
                  return (
                    <SettingsToggleRow
                      key={sc.id}
                      icon={shortcutIconMap[sc.id]}
                      title={sc.label}
                      subtitle={isLastActive ? 'At least one shortcut stays visible' : undefined}
                      checked={active}
                      onChange={() => toggleShortcut(sc.id)}
                    />
                  );
                })}
              </SettingsSection>
            </>
          )}

          {tab === 'favorites' && (
            <SettingsSection label="Favorite Sites">
              <SettingsToggleRow
                icon="BOOKMARKS"
                title="Show favorite sites"
                subtitle="Pin your speed dial grid underneath shortcuts"
                checked={hp.showFavorites !== false}
                onChange={(next) =>
                  onUpdate((s) => ({
                    ...s,
                    homepage: { ...s.homepage, showFavorites: next },
                  }))
                }
              />
              <HomepageControlGroup
                icon="CUSTOMIZE"
                title="Favorites shape layout"
                subtitle="Match your shortcuts or pick a distinct tile style"
              >
                <HomepageOptionPills
                  options={[
                    { id: 'round', label: 'Round' },
                    { id: 'material_dynamic', label: 'Material Dynamic' },
                    { id: 'squircle', label: 'Squircle' },
                    { id: 'pill', label: 'Pill' },
                  ]}
                  value={activeFavoritesLayout}
                  onChange={(layout) =>
                    onUpdate((s) => ({
                      ...s,
                      homepage: { ...s.homepage, showFavorites: true, favoritesLayout: layout },
                    }))
                  }
                />
              </HomepageControlGroup>
            </SettingsSection>
          )}

          {tab === 'layout' && (
            <>
              <SettingsSection label="Home Elements">
                <SettingsToggleRow
                  icon="HISTORY"
                  title="Date & time"
                  subtitle="Show the live clock and date on the left side"
                  checked={hp.showDateTime !== false}
                  onChange={(next) =>
                    onUpdate((s) => ({
                      ...s,
                      homepage: { ...s.homepage, showDateTime: next },
                    }))
                  }
                />
                <SettingsToggleRow
                  icon="GLOBE"
                  title="Recent activity"
                  subtitle="Display recently visited sites in normal mode"
                  checked={hp.showRecentActivity !== false}
                  onChange={(next) => {
                    if (next) setPreviewIncognito(false);
                    onUpdate((s) => ({
                      ...s,
                      homepage: { ...s.homepage, showRecentActivity: next },
                    }));
                  }}
                />
                <SettingsToggleRow
                  icon="DAY"
                  title="Top bar controls"
                  subtitle="Show the quick dark/light theme toggle on the right"
                  checked={hp.showTopBarControls}
                  onChange={(next) =>
                    onUpdate((s) => ({
                      ...s,
                      homepage: { ...s.homepage, showTopBarControls: next },
                    }))
                  }
                />
              </SettingsSection>

              <SettingsSection label="Preview & Reset">
                <SettingsToggleRow
                  icon="INCOGNITO"
                  title="Incognito preview"
                  subtitle="Inspect how the homepage adapts in private mode"
                  checked={previewIncognito}
                  onChange={setPreviewIncognito}
                />
                <SettingsRow
                  icon="RELOAD"
                  title="Reset to Breeze defaults"
                  subtitle="Restore layout, shapes, clock, and surface preset"
                  showChevron
                  onClick={resetHomepage}
                />
              </SettingsSection>
            </>
          )}
        </div>
      </div>
    </SettingsScaffold>
  );
};

const BrandIconBadge: React.FC<{
  bg?: string;
  color?: string;
  children: React.ReactNode;
}> = ({ bg = 'var(--vish-primary-soft)', color = 'var(--vish-primary)', children }) => (
  <div
    className="w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0"
    style={{ backgroundColor: bg, color }}
  >
    {children}
  </div>
);

export const SettingsAboutScreen: React.FC<{
  availableRelease?: AppReleaseInfo | null;
  lastCheckedMs?: number;
  onOpenUpdates: () => void;
  onOpenUrl: (url: string, title?: string) => void;
  onShowStatus: (msg: string) => void;
  onBack: () => void;
}> = ({
  availableRelease = null,
  lastCheckedMs = 0,
  onOpenUpdates,
  onOpenUrl,
  onShowStatus,
  onBack,
}) => {
  const [copiedKey, setCopiedKey] = useState<'upi' | 'tg' | 'gh' | 'bmc' | null>(null);

  const copyText = (text: string, key: 'upi' | 'tg' | 'gh' | 'bmc', label: string) => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedKey(key);
        onShowStatus(`${label} copied`);
        window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
      })
      .catch(() => onShowStatus(`Could not copy ${label.toLowerCase()}`));
  };

  return (
    <SettingsScaffold title="About" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        {/* Hero Card */}
        <SettingsCard className="shrink-0 py-7 px-4 flex flex-col items-center gap-2 text-center">
          <BreezeAppIcon size={72} glow />
          <div className="w-full flex justify-center mt-1.5" role="heading" aria-level={2} aria-label="Breeze Browser">
            <svg
              viewBox="0 0 340 40"
              className="w-[260px] sm:w-[288px] max-w-full h-auto block"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="breezeAboutWordmarkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" className="breeze-wm-s1" />
                  <stop offset="46%" className="breeze-wm-s2" />
                  <stop offset="100%" className="breeze-wm-s3" />
                </linearGradient>
              </defs>
              <text
                x="170"
                y="28"
                textAnchor="middle"
                fill="url(#breezeAboutWordmarkGrad)"
                fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
                fontSize="22"
                fontWeight="700"
                letterSpacing="3.8"
              >
                BREEZE BROWSER
              </text>
            </svg>
          </div>
          <div className="text-[13.5px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
            v{APP_VERSION} ({APP_BUILD_CHANNEL}) · {APP_PACKAGE_ID}
          </div>
          <div
            className="mt-1 px-3 py-1 rounded-full text-[11.5px] font-semibold border"
            style={{
              backgroundColor: availableRelease ? 'var(--vish-primary)' : 'var(--vish-primary-soft)',
              borderColor: availableRelease ? 'var(--vish-primary)' : 'var(--breeze-accent-border)',
              color: availableRelease ? 'var(--vish-on-primary)' : 'var(--vish-primary)',
            }}
          >
            {availableRelease ? `Update v${availableRelease.version} ready` : 'Up to date'}
          </div>
        </SettingsCard>

        {/* Updates */}
        <SettingsSection label="Updates">
          <SettingsRow
            icon="DOWNLOADS"
            title="App updates"
            subtitle={
              availableRelease
                ? `Version ${availableRelease.version} is available · Tap to view what's new`
                : `Current: v${APP_VERSION} · Last checked: ${formatLastChecked(lastCheckedMs)}`
            }
            onClick={onOpenUpdates}
            trailing={
              <div className="flex items-center gap-1.5 shrink-0">
                {availableRelease && (
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--vish-primary)' }}
                    aria-label="New update available"
                  />
                )}
                <VishIcon type="CHEVRON_RIGHT" size={18} color="var(--vish-on-surface-variant)" />
              </div>
            }
          />
        </SettingsSection>

        {/* Support the app */}
        <SettingsSection label="Support the App">
          <div
            className="w-full px-4 py-3.5 flex items-center gap-3.5 cursor-pointer vish-row-interactive"
            onClick={() => onOpenUrl(SUPPORT_LINKS.buyMeACoffee, 'Buy Me a Coffee')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenUrl(SUPPORT_LINKS.buyMeACoffee, 'Buy Me a Coffee');
              }
            }}
          >
            <BrandIconBadge bg="rgba(250, 204, 21, 0.16)" color="#eab308">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                <path d="M6 2v3M10 2v3M14 2v3" />
              </svg>
            </BrandIconBadge>
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-medium leading-snug" style={{ color: 'var(--vish-on-surface)' }}>
                Buy Me a Coffee
              </div>
              <div className="text-[12.5px] leading-snug mt-0.5 truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                buymeacoffee.com/thegoatvishy
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => copyText(SUPPORT_LINKS.buyMeACoffee, 'bmc', 'Support link')}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
                title="Copy link"
                aria-label="Copy Buy Me a Coffee link"
              >
                <VishIcon
                  type={copiedKey === 'bmc' ? 'CHECK_CIRCLE' : 'COPY'}
                  size={16}
                  color={copiedKey === 'bmc' ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)'}
                />
              </button>
              <a
                href={SUPPORT_LINKS.buyMeACoffee}
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full flex items-center justify-center vish-icon-btn"
                title="Open in new tab"
                aria-label="Open Buy Me a Coffee externally"
              >
                <VishIcon type="EXTERNAL" size={16} color="var(--vish-on-surface-variant)" />
              </a>
            </div>
          </div>

          <div className="w-full px-4 py-3.5 flex flex-col gap-3">
            <div className="flex items-center gap-3.5">
              <BrandIconBadge bg="rgba(34, 197, 94, 0.14)" color="#22c55e">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 3h12M6 8h12M6 13h3a4 4 0 0 0 0-8" />
                  <path d="M6 13l8.5 8" />
                </svg>
              </BrandIconBadge>
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-medium leading-snug" style={{ color: 'var(--vish-on-surface)' }}>
                  UPI (India)
                </div>
                <div className="text-[12.5px] leading-snug mt-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                  Direct support for Indian users
                </div>
              </div>
            </div>
            <div
              className="rounded-[16px] border px-2.5 py-2 flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--breeze-subtle-fill)',
                borderColor: 'var(--breeze-border)',
              }}
            >
              <span
                className="flex-1 min-w-0 text-[12.5px] font-semibold tracking-[0.005em] select-all truncate"
                style={{ color: 'var(--vish-on-surface)' }}
                title={SUPPORT_LINKS.upiId}
              >
                {SUPPORT_LINKS.upiId}
              </span>
              <button
                type="button"
                onClick={() => copyText(SUPPORT_LINKS.upiId, 'upi', 'UPI ID')}
                className="px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold cursor-pointer transition-all active:scale-95 shrink-0 inline-flex items-center gap-1 whitespace-nowrap"
                style={{
                  backgroundColor: copiedKey === 'upi' ? 'var(--vish-primary)' : 'var(--vish-surface)',
                  color: copiedKey === 'upi' ? 'var(--vish-on-primary)' : 'var(--vish-primary)',
                  border: '1px solid var(--breeze-border)',
                }}
              >
                <VishIcon
                  type={copiedKey === 'upi' ? 'CHECK_CIRCLE' : 'COPY'}
                  size={12}
                  color="currentColor"
                />
                {copiedKey === 'upi' ? 'Copied' : 'Copy'}
              </button>
              <a
                href={SUPPORT_LINKS.upiPayUrl}
                className="px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold transition-all active:scale-95 shrink-0 inline-flex items-center gap-1 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--vish-primary)',
                  color: 'var(--vish-on-primary)',
                }}
              >
                <VishIcon type="EXTERNAL" size={12} color="currentColor" />
                Pay via app
              </a>
            </div>
          </div>
        </SettingsSection>

        {/* Connect */}
        <SettingsSection label="Connect">
          <div
            className="w-full px-4 py-3.5 flex items-center gap-3.5 cursor-pointer vish-row-interactive"
            onClick={() => onOpenUrl(SUPPORT_LINKS.telegramUrl, 'Breeze Browser Telegram')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenUrl(SUPPORT_LINKS.telegramUrl, 'Breeze Browser Telegram');
              }
            }}
          >
            <BrandIconBadge bg="rgba(56, 189, 248, 0.16)" color="#38bdf8">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 2L11 13" />
                <path d="M22 2l-7 20-4-9-9-4Z" />
              </svg>
            </BrandIconBadge>
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-medium leading-snug" style={{ color: 'var(--vish-on-surface)' }}>
                Telegram group
              </div>
              <div className="text-[12.5px] leading-snug mt-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                {SUPPORT_LINKS.telegramHandle} · News, feedback & support
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => copyText(SUPPORT_LINKS.telegramHandle, 'tg', 'Telegram handle')}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
                title="Copy handle"
                aria-label="Copy Telegram handle"
              >
                <VishIcon
                  type={copiedKey === 'tg' ? 'CHECK_CIRCLE' : 'COPY'}
                  size={16}
                  color={copiedKey === 'tg' ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)'}
                />
              </button>
              <a
                href={SUPPORT_LINKS.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full flex items-center justify-center vish-icon-btn"
                title="Open Telegram"
                aria-label="Open Telegram group"
              >
                <VishIcon type="EXTERNAL" size={16} color="var(--vish-on-surface-variant)" />
              </a>
            </div>
          </div>
        </SettingsSection>

        {/* Other projects */}
        <SettingsSection label="Other Projects">
          <div
            className="w-full px-4 py-3.5 flex items-center gap-3.5 cursor-pointer vish-row-interactive"
            onClick={() => onOpenUrl(SUPPORT_LINKS.githubUrl, 'GitHub · thegoatvishy-art')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenUrl(SUPPORT_LINKS.githubUrl, 'GitHub · thegoatvishy-art');
              }
            }}
          >
            <BrandIconBadge>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
            </BrandIconBadge>
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-medium leading-snug" style={{ color: 'var(--vish-on-surface)' }}>
                GitHub
              </div>
              <div className="text-[12.5px] leading-snug mt-0.5 truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                github.com/thegoatvishy-art
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => copyText(SUPPORT_LINKS.githubUrl, 'gh', 'GitHub URL')}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
                title="Copy GitHub link"
                aria-label="Copy GitHub link"
              >
                <VishIcon
                  type={copiedKey === 'gh' ? 'CHECK_CIRCLE' : 'COPY'}
                  size={16}
                  color={copiedKey === 'gh' ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)'}
                />
              </button>
              <a
                href={SUPPORT_LINKS.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full flex items-center justify-center vish-icon-btn"
                title="Open GitHub"
                aria-label="Open GitHub profile"
              >
                <VishIcon type="EXTERNAL" size={16} color="var(--vish-on-surface-variant)" />
              </a>
            </div>
          </div>
        </SettingsSection>

        {/* App Information */}
        <SettingsSection label="App Information">
          <SettingsRow icon="INFO" title="Package ID" subtitle={APP_PACKAGE_ID} />
          <SettingsRow icon="CODE" title="Engine" subtitle="Web Standards + TypeScript Core" />
          <SettingsRow icon="SHIELD_CHECK" title="Privacy" subtitle="Zero telemetry · Zero analytics · Local-first" />
          <SettingsRow icon="BOOKMARKS" title="License" subtitle="Original Breeze Browser implementation (MIT)" />
        </SettingsSection>
      </div>
    </SettingsScaffold>
  );
};

export const SettingsUpdatesScreen: React.FC<{
  autoCheck: boolean;
  checking: boolean;
  checkStatus: 'idle' | 'up_to_date' | 'update_available' | 'unavailable';
  lastCheckedMs: number;
  availableRelease: AppReleaseInfo | null;
  onToggleAutoCheck: (next: boolean) => void;
  onCheckNow: () => void;
  onPreviewHomePopup: () => void;
  onOpenReleasePopup: (release: AppReleaseInfo) => void;
  onOpenUrl: (url: string, title?: string) => void;
  onBack: () => void;
}> = ({
  autoCheck,
  checking,
  checkStatus,
  lastCheckedMs,
  availableRelease,
  onToggleAutoCheck,
  onCheckNow,
  onPreviewHomePopup,
  onOpenReleasePopup,
  onOpenUrl,
  onBack,
}) => {
  const statusText = checking
    ? 'Checking for updates…'
    : availableRelease
      ? `Update v${availableRelease.version} is available`
      : checkStatus === 'unavailable'
        ? 'Could not reach update server right now'
        : `You're up to date (v${APP_VERSION})`;

  return (
    <SettingsScaffold title="Updates" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsCard className="py-7 px-5 flex flex-col items-center text-center gap-2.5">
          <BreezeAppIcon size={60} glow />
          <div className="text-[19px] font-bold tracking-[-0.015em]" style={{ color: 'var(--vish-on-surface)' }}>
            {availableRelease ? `Version ${availableRelease.version} available` : `Breeze Browser v${APP_VERSION}`}
          </div>
          <div className="text-[13px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
            {statusText}
          </div>
          <div className="text-[11.5px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
            Last checked: {formatLastChecked(lastCheckedMs)}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={checking}
              onClick={onCheckNow}
              className="px-5 py-2.5 rounded-full text-[13.5px] font-semibold cursor-pointer transition-all active:scale-95 disabled:opacity-60 inline-flex items-center gap-2"
              style={{
                backgroundColor: 'var(--vish-primary)',
                color: 'var(--vish-on-primary)',
              }}
            >
              <VishIcon type="RELOAD" size={15} color="currentColor" className={checking ? 'animate-spin' : ''} />
              {checking ? 'Checking…' : 'Check for updates'}
            </button>
            {availableRelease && (
              <button
                type="button"
                onClick={() => onOpenReleasePopup(availableRelease)}
                className="px-4 py-2.5 rounded-full text-[13.5px] font-semibold border cursor-pointer transition-all active:scale-95"
                style={{
                  backgroundColor: 'var(--vish-surface)',
                  borderColor: 'var(--breeze-border)',
                  color: 'var(--vish-primary)',
                }}
              >
                View update window
              </button>
            )}
          </div>
        </SettingsCard>

        <SettingsSection label="Update Alerts">
          <SettingsToggleRow
            icon="RELOAD"
            title="Auto-check on home page"
            subtitle="Silently check for new releases and show an update window on home"
            checked={autoCheck}
            onChange={onToggleAutoCheck}
          />
          <SettingsRow
            icon="EYE"
            title="Preview home update window"
            subtitle="See how new version notes and features appear on the home page"
            showChevron
            onClick={onPreviewHomePopup}
          />
          <SettingsRow
            icon="EXTERNAL"
            title="Release channel"
            subtitle="github.com/thegoatvishy-art"
            showChevron
            onClick={() => onOpenUrl(SUPPORT_LINKS.githubUrl, 'Breeze Releases on GitHub')}
          />
        </SettingsSection>

        <SettingsSection label={`What's New in v${CURRENT_RELEASE.version}`}>
          <div className="px-4 py-3.5 flex flex-col gap-3">
            <div className="text-[13px] leading-relaxed" style={{ color: 'var(--vish-on-surface-variant)' }}>
              {CURRENT_RELEASE.summary}
            </div>
            <div className="flex flex-col gap-2">
              {CURRENT_RELEASE.newFeatures.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-[13px] leading-snug">
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: 'var(--vish-primary-soft)' }}
                  >
                    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M3.2 8.2L6.5 11.5L12.8 4.8"
                        stroke="var(--vish-primary)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span style={{ color: 'var(--vish-on-surface)' }}>{item}</span>
                </div>
              ))}
            </div>
          </div>
          {CURRENT_RELEASE.improvements.map((imp, idx) => (
            <SettingsRow key={idx} icon="CHECK_CIRCLE" title={imp} />
          ))}
        </SettingsSection>
      </div>
    </SettingsScaffold>
  );
};
