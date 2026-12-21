import React from 'react';
import { StartupBehavior, VishSettingsState } from '../state/settingsModels';
import {
  SettingsCard,
  SettingsRow,
  SettingsScaffold,
  SettingsSection,
  SettingsToggleRow,
} from './SettingsHelpers';
import { VishIcon } from '../components/VishIcon';

export const SettingsTabsScreen: React.FC<{
  settings: VishSettingsState;
  archivedTabsCount: number;
  archivedGroupsCount: number;
  groupsCount: number;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onClearArchive: () => void;
  onBack: () => void;
}> = ({
  settings,
  archivedTabsCount,
  archivedGroupsCount,
  groupsCount,
  onUpdate,
  onClearArchive,
  onBack,
}) => {
  const archiveTotal = archivedTabsCount + archivedGroupsCount;

  return (
    <SettingsScaffold title="Tab settings" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        {/* Live compact layout preview card */}
        <SettingsCard className="p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span
              className="text-[11px] font-semibold tracking-[0.08em] uppercase"
              style={{ color: 'var(--vish-primary)' }}
            >
              Tab Switcher Preview
            </span>
            <span className="text-[11.5px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
              {settings.tabViewMode === 'grid' ? '2-col Grid' : 'Compact List'}
            </span>
          </div>
          {settings.tabShowPinnedStrip && (
            <div className="grid grid-cols-2 gap-1.5">
              {['DuckDuckGo', 'Wikipedia'].map((label) => (
                <div
                  key={label}
                  className="h-7 px-2 rounded-lg border flex items-center gap-1.5 text-[10.5px] font-medium"
                  style={{
                    backgroundColor: 'var(--breeze-subtle-fill)',
                    borderColor: 'var(--breeze-border)',
                  }}
                >
                  <VishIcon type="PIN" size={11} color="var(--vish-primary)" filled />
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </div>
          )}
          <div
            className={
              settings.tabViewMode === 'grid' ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-1.5'
            }
          >
            {['MDN Docs', 'GitHub'].map((title) => (
              <div
                key={title}
                className="rounded-xl border p-2 flex flex-col gap-1.5"
                style={{
                  backgroundColor: 'var(--breeze-subtle-fill)',
                  borderColor: 'var(--breeze-border)',
                }}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-4 h-4 rounded-full text-[8.5px] font-bold flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--vish-primary-soft)',
                      color: 'var(--vish-primary)',
                    }}
                  >
                    {title[0]}
                  </span>
                  <span className="text-[11px] font-semibold truncate">{title}</span>
                </div>
                {settings.tabViewMode === 'grid' && settings.tabShowPreviews && (
                  <div
                    className="h-10 rounded-lg border p-1.5 flex flex-col justify-center gap-1"
                    style={{
                      backgroundColor: 'var(--vish-surface)',
                      borderColor: 'var(--breeze-divider)',
                    }}
                  >
                    <div
                      className="h-1 rounded-full w-4/5"
                      style={{ backgroundColor: 'var(--breeze-divider)' }}
                    />
                    <div
                      className="h-1 rounded-full w-3/5"
                      style={{ backgroundColor: 'var(--breeze-divider)' }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </SettingsCard>

        {/* Layout & Appearance */}
        <SettingsSection label="Layout & Appearance">
          <div className="px-4 py-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-3.5">
              <div
                className="w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--vish-primary-soft)' }}
              >
                <VishIcon
                  type={settings.tabViewMode === 'grid' ? 'TOOLS' : 'LIST_VIEW'}
                  size={19}
                  color="var(--vish-primary)"
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-medium leading-snug">Default view layout</div>
                <div className="text-[12.5px] leading-snug mt-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                  Choose card grid or compact list in the tab switcher
                </div>
              </div>
            </div>
            <div
              className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl border"
              style={{
                backgroundColor: 'var(--breeze-subtle-fill)',
                borderColor: 'var(--breeze-border)',
              }}
            >
              {(['grid', 'list'] as const).map((m) => {
                const active = settings.tabViewMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdate((s) => ({ ...s, tabViewMode: m }))}
                    className="h-9 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--vish-primary)' : 'transparent',
                      color: active ? 'var(--vish-on-primary)' : 'var(--vish-on-surface-variant)',
                    }}
                  >
                    <VishIcon type={m === 'grid' ? 'TOOLS' : 'LIST_VIEW'} size={16} color="currentColor" />
                    <span>{m === 'grid' ? 'Grid' : 'List'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <SettingsToggleRow
            icon="PIN"
            title="Show pinned tabs strip"
            subtitle="Display pinned tabs in a 2-column strip at the top"
            checked={settings.tabShowPinnedStrip}
            onChange={(v) => onUpdate((s) => ({ ...s, tabShowPinnedStrip: v }))}
          />
          <SettingsToggleRow
            icon="IMAGES"
            title="Show page previews"
            subtitle="Display preview cards inside Grid view tabs"
            checked={settings.tabShowPreviews}
            onChange={(v) => onUpdate((s) => ({ ...s, tabShowPreviews: v }))}
          />
          <SettingsToggleRow
            icon="TAB"
            title="Show horizontal tab bar"
            subtitle="Keep a scrollable tab strip along the top of the browser"
            checked={settings.enableTabBar}
            onChange={(v) => onUpdate((s) => ({ ...s, enableTabBar: v }))}
          />
        </SettingsSection>

        {/* Gestures & Behavior */}
        <SettingsSection label="Gestures & Behavior">
          <SettingsToggleRow
            icon="ARCHIVE"
            title="Swipe actions"
            subtitle="Swipe right to archive, left to close tabs and folders"
            checked={settings.tabSwipeEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, tabSwipeEnabled: v }))}
          />
          <SettingsToggleRow
            icon="DRAG_HANDLE"
            title="Drag to reorder"
            subtitle="Long-press or drag the handle to reorder tabs & folders"
            checked={settings.tabDragEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, tabDragEnabled: v }))}
          />
          <SettingsToggleRow
            icon="FOLDER"
            title="Auto-remove empty groups"
            subtitle="Clean up tab groups automatically when their last tab leaves"
            checked={settings.tabAutoPruneEmptyGroups}
            onChange={(v) => onUpdate((s) => ({ ...s, tabAutoPruneEmptyGroups: v }))}
          />
          <SettingsToggleRow
            icon="INFO"
            title="Show undo close toast"
            subtitle="Display an Undo action after closing or archiving tabs"
            checked={settings.showUndoCloseToast}
            onChange={(v) => onUpdate((s) => ({ ...s, showUndoCloseToast: v }))}
          />
          <SettingsToggleRow
            icon="SHIELD_ALERT"
            title="Confirm before closing all"
            subtitle="Ask for confirmation before closing all tabs in a mode"
            checked={settings.tabConfirmCloseAll}
            onChange={(v) => onUpdate((s) => ({ ...s, tabConfirmCloseAll: v }))}
          />
          <SettingsToggleRow
            icon="INCOGNITO"
            title="Remember last tab mode"
            subtitle="Reopen the Tab Manager on Tabs or Incognito where you left off"
            checked={settings.tabRememberMode}
            onChange={(v) => onUpdate((s) => ({ ...s, tabRememberMode: v }))}
          />
          <SettingsToggleRow
            icon="HISTORY"
            title="Restore tabs on startup"
            subtitle="Keep open tabs, pins, and groups across restarts"
            checked={settings.startupBehavior === StartupBehavior.RESTORE_TABS}
            onChange={(v) =>
              onUpdate((s) => ({
                ...s,
                startupBehavior: v ? StartupBehavior.RESTORE_TABS : StartupBehavior.DONT_RESTORE,
              }))
            }
          />
        </SettingsSection>

        {/* Storage & Archive */}
        <SettingsSection label="Groups & Archive">
          <SettingsRow
            icon="FOLDER"
            title="Active tab groups"
            subtitle={`${groupsCount} folder${groupsCount === 1 ? '' : 's'} currently organized`}
          />
          <SettingsRow
            icon="ARCHIVE"
            title="Archived items"
            subtitle={`${archivedTabsCount} tab${archivedTabsCount === 1 ? '' : 's'} · ${archivedGroupsCount} folder${archivedGroupsCount === 1 ? '' : 's'}`}
            trailing={
              archiveTotal > 0 ? (
                <button
                  type="button"
                  onClick={onClearArchive}
                  className="px-3 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer active:scale-95 transition-transform"
                  style={{
                    backgroundColor: 'var(--breeze-danger-bg)',
                    color: 'var(--breeze-danger)',
                  }}
                >
                  Clear
                </button>
              ) : undefined
            }
          />
        </SettingsSection>
      </div>
    </SettingsScaffold>
  );
};
