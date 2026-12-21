import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { extractHost } from '../core/vishUrl';
import {
  ArchivedTabEntry,
  ArchivedTabGroup,
  BrowserTab,
  TAB_GROUP_COLORS,
  TabGroup,
} from '../state/extraDataModels';
import { ThemeMode, VishSettingsState } from '../state/settingsModels';
import { VishIcon } from './VishIcon';

interface TabManagerViewProps {
  tabs: BrowserTab[];
  activeTabId: number;
  groups: TabGroup[];
  archivedTabs: ArchivedTabEntry[];
  archivedGroups: ArchivedTabGroup[];
  settings: VishSettingsState;
  isDarkTheme: boolean;
  onSelectTab: (id: number) => void;
  onCloseTab: (id: number) => void;
  onNewTab: (incognito: boolean) => void;
  onToggleViewMode: (next: 'grid' | 'list') => void;
  onOpenTabSettings: () => void;
  onDismiss: () => void;
  // Advanced Tab Manager actions from useBrowserState
  onTogglePinTab: (id: number) => void;
  onSetTabsPinned: (ids: number[], pinned: boolean) => void;
  onCreateGroup: (name: string, color: string, incognito: boolean, tabIds: number[]) => void;
  onUpdateGroup: (groupId: string, name: string, color: string) => void;
  onToggleGroupCollapsed: (groupId: string) => void;
  onMoveTabsToGroup: (tabIds: number[], groupId: string | null) => void;
  onUngroupAll: (groupId: string) => void;
  onReorderTabs: (fromId: number, toId: number) => void;
  onMoveTabIntoGroup: (tabId: number, groupId: string) => void;
  onReorderGroups: (fromId: string, toId: string) => void;
  onDeleteTabWithUndo: (id: number) => (() => void) | null;
  onDeleteTabsBulkWithUndo: (ids: number[]) => (() => void) | null;
  onArchiveTabsWithUndo: (ids: number[]) => (() => void) | null;
  onCloseAllInMode: (incognito: boolean) => (() => void) | null;
  onDeleteGroupWithUndo: (groupId: string) => (() => void) | null;
  onArchiveGroupWithUndo: (groupId: string) => (() => void) | null;
  onRestoreArchivedTab: (archivedId: string) => void;
  onDeleteArchivedTab: (archivedId: string) => void;
  onRestoreArchivedGroup: (archivedGroupId: string) => void;
  onDeleteArchivedGroup: (archivedGroupId: string) => void;
  onClearAllArchive: () => void;
}

type SheetState =
  | { kind: 'none' }
  | { kind: 'main_menu' }
  | { kind: 'close_all' }
  | { kind: 'tab_menu'; tabId: number }
  | { kind: 'group_menu'; groupId: string }
  | { kind: 'group_editor'; existing: TabGroup | null; tabIds: number[] }
  | { kind: 'group_picker'; tabIds: number[] }
  | { kind: 'archive' };

const HOLD_MS = 220;
const CANCEL_MOVE_PX = 12;

function getTabDomain(tab: { isHome: boolean; isIncognito: boolean; url: string }): string {
  if (tab.isHome) return tab.isIncognito ? 'breeze://incognito' : 'breeze://home';
  return extractHost(tab.url) || tab.url || 'about:blank';
}

function getTabLetter(tab: { isHome: boolean; isIncognito: boolean; title: string; url: string }): string {
  if (tab.isHome) return tab.isIncognito ? 'P' : 'B';
  const host = extractHost(tab.url);
  const src = (host || tab.title || 'B').replace(/^www\./i, '').trim();
  return (src[0] || 'B').toUpperCase();
}

interface RectSnapshot {
  id: string;
  el: HTMLElement;
  rect: DOMRect;
}

/**
 * Pure DOM FLIP hit-test against original snapshotted rects so adjacent siblings
 * never oscillate while sliding out of the way.
 */
function findTargetSlotIndex(
  snapshots: RectSnapshot[],
  pointerX: number,
  pointerY: number,
  margin = 10
): number {
  for (let i = 0; i < snapshots.length; i += 1) {
    const r = snapshots[i].rect;
    if (
      pointerX >= r.left - margin &&
      pointerX <= r.right + margin &&
      pointerY >= r.top - margin &&
      pointerY <= r.bottom + margin
    ) {
      return i;
    }
  }
  return -1;
}

function isPointInsideRect(r: DOMRect, x: number, y: number, pad = 6): boolean {
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}

function clearSiblingShifts(snapshots: RectSnapshot[]) {
  for (let i = 0; i < snapshots.length; i += 1) {
    const el = snapshots[i].el;
    el.style.transform = '';
    el.classList.remove('tm-flip-shift');
  }
}

function applySiblingShifts(snapshots: RectSnapshot[], fromIdx: number, toIdx: number) {
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) {
    for (let i = 0; i < snapshots.length; i += 1) {
      if (i === fromIdx) continue;
      snapshots[i].el.classList.add('tm-flip-shift');
      snapshots[i].el.style.transform = '';
    }
    return;
  }

  for (let origIdx = 0; origIdx < snapshots.length; origIdx += 1) {
    if (origIdx === fromIdx) continue;
    const item = snapshots[origIdx];
    let targetIdx = origIdx;

    if (fromIdx < toIdx) {
      if (origIdx > fromIdx && origIdx <= toIdx) {
        targetIdx = origIdx - 1;
      }
    } else if (origIdx >= toIdx && origIdx < fromIdx) {
      targetIdx = origIdx + 1;
    }

    item.el.classList.add('tm-flip-shift');
    if (targetIdx !== origIdx) {
      const targetRect = snapshots[targetIdx].rect;
      const dx = targetRect.left - item.rect.left;
      const dy = targetRect.top - item.rect.top;
      item.el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    } else {
      item.el.style.transform = '';
    }
  }
}

interface TabGestureParams {
  tab: BrowserTab;
  containerKey: string;
  allowSwipe: boolean;
  cardEl: HTMLDivElement;
  shellEl: HTMLDivElement;
  bgEl: HTMLDivElement | null;
}

interface GroupGestureParams {
  group: TabGroup;
  tabCount: number;
  headerEl: HTMLDivElement;
  shellEl: HTMLDivElement;
  bgEl: HTMLDivElement | null;
  cardEl: HTMLElement;
}

interface TabCardProps {
  tab: BrowserTab;
  containerKey: string;
  viewMode: 'grid' | 'list';
  showPreviews: boolean;
  dragEnabled: boolean;
  isDarkTheme: boolean;
  selectMode: boolean;
  isSelected: boolean;
  isCurrent: boolean;
  isSettled: boolean;
  onStartTabPointer: (e: React.PointerEvent<HTMLDivElement>, params: TabGestureParams) => void;
  onCardClick: (tab: BrowserTab) => void;
  onOpenMenu: (tabId: number) => void;
}

const TabCard = memo<TabCardProps>(
  ({
    tab,
    containerKey,
    viewMode,
    showPreviews,
    dragEnabled,
    isDarkTheme,
    selectMode,
    isSelected,
    isCurrent,
    isSettled,
    onStartTabPointer,
    onCardClick,
    onOpenMenu,
  }) => {
    const shellRef = useRef<HTMLDivElement | null>(null);
    const cardRef = useRef<HTMLDivElement | null>(null);
    const bgRef = useRef<HTMLDivElement | null>(null);

    const domain = getTabDomain(tab);
    const letter = getTabLetter(tab);

    // Ensure clean inline transform/opacity if restored via Undo
    useEffect(() => {
      if (cardRef.current) {
        cardRef.current.style.transform = '';
        cardRef.current.style.opacity = '';
        cardRef.current.classList.remove('tm-springing', 'tm-drag-origin', 'tm-card-holding', 'tm-drop-tab');
      }
      if (bgRef.current) {
        bgRef.current.classList.remove('show-archive', 'show-delete');
      }
    }, [tab.id, tab.groupId, tab.pinned]);

    return (
      <div
        ref={shellRef}
        data-tab-shell={tab.id}
        data-tab-container={containerKey}
        className={`relative rounded-[16px] overflow-hidden touch-pan-y ${
          viewMode === 'grid'
            ? showPreviews
              ? 'aspect-[3/4] min-h-[200px]'
              : 'min-h-[82px]'
            : ''
        }`}
        style={{ backgroundColor: 'var(--tm-surface)' }}
      >
        {/* Exact reference swipe action backdrop */}
        <div ref={bgRef} className="tm-swipe-bg">
          <span className="tm-swipe-action tm-swipe-action-left">
            <VishIcon type="ARCHIVE" size={17} />
            <span>Archive</span>
          </span>
          <span className="tm-swipe-action tm-swipe-action-right">
            <span>Delete</span>
            <VishIcon type="TRASH" size={17} />
          </span>
        </div>

        {/* Interactive card */}
        <div
          ref={cardRef}
          data-tab-id={tab.id}
          data-tab-card-container={containerKey}
          onPointerDown={(e) => {
            if (!cardRef.current || !shellRef.current) return;
            onStartTabPointer(e, {
              tab,
              containerKey,
              allowSwipe: true,
              cardEl: cardRef.current,
              shellEl: shellRef.current,
              bgEl: bgRef.current,
            });
          }}
          onClick={() => onCardClick(tab)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className={`relative z-10 w-full h-full rounded-[16px] border flex flex-col overflow-hidden cursor-pointer select-none tm-no-callout transition-[border-color,background-color,opacity,box-shadow] duration-150 ${
            isSettled ? 'tm-card-settle' : ''
          }`}
          style={{
            backgroundColor: isSelected ? 'var(--tm-accent-soft)' : 'var(--tm-surface-2)',
            borderColor: isSelected || isCurrent ? 'var(--tm-accent)' : 'var(--tm-border)',
            boxShadow: isSelected
              ? '0 0 0 1.5px var(--tm-accent)'
              : isDarkTheme
                ? '0 4px 16px rgba(0, 0, 0, 0.42)'
                : '0 2px 10px rgba(9, 9, 11, 0.05)',
            willChange: 'transform',
          }}
        >
          <div
            className={`flex items-center min-w-0 shrink-0 ${
              viewMode === 'list' ? 'py-[10px] pl-[9px] pr-[8px] gap-[8px]' : 'py-[7px] pl-[7px] pr-[6px] gap-[6px]'
            }`}
          >
            {selectMode ? (
              <span
                className="w-[19px] h-[19px] rounded-full border-[1.8px] flex items-center justify-center shrink-0 transition-colors"
                style={{
                  backgroundColor: isSelected ? 'var(--tm-accent)' : 'var(--tm-bg)',
                  borderColor: isSelected ? 'var(--tm-accent)' : 'var(--tm-border-strong)',
                  color: 'var(--tm-accent-fg)',
                }}
              >
                {isSelected && <VishIcon type="CHECK" size={12} weight={500} />}
              </span>
            ) : (
              dragEnabled && (
                <span
                  data-drag-handle="tab"
                  aria-label="Drag to reorder"
                  className="w-[20px] h-[24px] flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing touch-none rounded-[6px]"
                  style={{ color: 'var(--tm-muted)' }}
                >
                  <VishIcon type="DRAG_HANDLE" size={14} />
                </span>
              )
            )}

            <span
              className="w-[22px] h-[22px] rounded-full border flex items-center justify-center text-[10.5px] font-bold shrink-0"
              style={{
                backgroundColor: 'var(--tm-favicon-bg)',
                borderColor: 'var(--tm-border)',
                color: 'var(--tm-favicon-fg)',
              }}
            >
              {tab.isIncognito && tab.isHome ? <VishIcon type="INCOGNITO" size={12} /> : letter}
            </span>

            <div className="flex-1 min-w-0">
              <div
                className={`font-semibold truncate leading-[1.25] ${
                  viewMode === 'list' ? 'text-[13.5px]' : 'text-[12.5px]'
                }`}
                style={{ color: 'var(--tm-fg)' }}
              >
                {tab.title}
              </div>
              {(viewMode === 'list' || !showPreviews) && (
                <div className="text-[11px] truncate mt-[1px]" style={{ color: 'var(--tm-muted)' }}>
                  {domain}
                </div>
              )}
            </div>

            {!selectMode && (
              <button
                type="button"
                aria-label="Tab options"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenMenu(tab.id);
                }}
                className="w-[24px] h-[24px] rounded-full flex items-center justify-center shrink-0 cursor-pointer hover:opacity-100 opacity-80"
                style={{ color: 'var(--tm-muted)' }}
              >
                <VishIcon type="MORE_VERT" size={16} />
              </button>
            )}
          </div>

          {viewMode === 'grid' && showPreviews && (
            <div
              className="flex-1 mx-[6px] mb-[6px] rounded-[11px] border p-[10px] flex flex-col justify-between overflow-hidden"
              style={{
                backgroundColor: 'var(--tm-preview)',
                borderColor: 'var(--tm-border)',
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-[4px]">
                  <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: 'var(--tm-border-strong)' }} />
                  <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: 'var(--tm-border-strong)' }} />
                  <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: 'var(--tm-border-strong)' }} />
                </div>
                {isCurrent && (
                  <span className="text-[9.5px] font-semibold" style={{ color: 'var(--tm-accent)' }}>
                    Active
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-[7px] my-auto py-1">
                <div className="h-[6px] rounded-full w-[85%]" style={{ backgroundColor: 'var(--tm-preview-line)' }} />
                <div className="h-[6px] rounded-full w-[65%]" style={{ backgroundColor: 'var(--tm-preview-line)' }} />
                <div className="h-[6px] rounded-full w-[45%]" style={{ backgroundColor: 'var(--tm-preview-line)' }} />
              </div>
              <span
                className="self-start max-w-full px-[7px] py-[2px] rounded-full text-[10px] font-medium truncate border"
                style={{
                  backgroundColor: 'var(--tm-surface)',
                  borderColor: 'var(--tm-border)',
                  color: 'var(--tm-muted)',
                }}
              >
                {domain}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }
);
TabCard.displayName = 'TabCard';

interface PinnedChipProps {
  tab: BrowserTab;
  selectMode: boolean;
  isSelected: boolean;
  isCurrent: boolean;
  isSettled: boolean;
  onStartTabPointer: (e: React.PointerEvent<HTMLDivElement>, params: TabGestureParams) => void;
  onCardClick: (tab: BrowserTab) => void;
  onUnpin: (tab: BrowserTab) => void;
}

const PinnedChip = memo<PinnedChipProps>(
  ({ tab, selectMode, isSelected, isCurrent, isSettled, onStartTabPointer, onCardClick, onUnpin }) => {
    const chipRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (chipRef.current) {
        chipRef.current.style.transform = '';
        chipRef.current.style.opacity = '';
        chipRef.current.classList.remove('tm-springing', 'tm-drag-origin', 'tm-card-holding', 'tm-drop-tab');
      }
    }, [tab.id, tab.pinned]);

    return (
      <div
        ref={chipRef}
        data-tab-shell={tab.id}
        data-tab-container="pinned"
        data-tab-id={tab.id}
        data-tab-card-container="pinned"
        onPointerDown={(e) => {
          if (!chipRef.current) return;
          onStartTabPointer(e, {
            tab,
            containerKey: 'pinned',
            allowSwipe: false,
            cardEl: chipRef.current,
            shellEl: chipRef.current,
            bgEl: null,
          });
        }}
        onClick={() => onCardClick(tab)}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className={`h-[44px] pl-[10px] pr-[6px] rounded-[13px] border flex items-center gap-[8px] min-w-0 w-full overflow-hidden cursor-pointer select-none tm-no-callout touch-pan-y transition-[border-color,background-color,opacity,box-shadow] duration-150 ${
          isSettled ? 'tm-card-settle' : ''
        }`}
        style={{
          backgroundColor: isSelected ? 'var(--tm-accent-soft)' : 'var(--tm-surface)',
          borderColor: isSelected || isCurrent ? 'var(--tm-accent)' : 'var(--tm-border)',
          boxShadow: isSelected ? '0 0 0 1.5px var(--tm-accent)' : undefined,
        }}
      >
        {selectMode ? (
          <span
            className="w-[18px] h-[18px] rounded-full border-[1.8px] flex items-center justify-center shrink-0"
            style={{
              backgroundColor: isSelected ? 'var(--tm-accent)' : 'var(--tm-bg)',
              borderColor: isSelected ? 'var(--tm-accent)' : 'var(--tm-border-strong)',
              color: 'var(--tm-accent-fg)',
            }}
          >
            {isSelected && <VishIcon type="CHECK" size={11} weight={500} />}
          </span>
        ) : (
          <span
            className="w-[22px] h-[22px] rounded-full border flex items-center justify-center text-[10.5px] font-bold shrink-0"
            style={{
              backgroundColor: 'var(--tm-favicon-bg)',
              borderColor: 'var(--tm-border)',
              color: 'var(--tm-favicon-fg)',
            }}
          >
            {tab.isIncognito && tab.isHome ? <VishIcon type="INCOGNITO" size={12} /> : getTabLetter(tab)}
          </span>
        )}
        <span className="flex-1 min-w-0 text-[12.5px] font-semibold truncate leading-[1.2]" style={{ color: 'var(--tm-fg)' }}>
          {tab.title}
        </span>
        {!selectMode && (
          <button
            type="button"
            title="Unpin tab"
            aria-label={`Unpin ${tab.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onUnpin(tab);
            }}
            className="w-[24px] h-[24px] rounded-full flex items-center justify-center shrink-0 cursor-pointer hover:opacity-100 opacity-70"
            style={{ color: 'var(--tm-muted)' }}
          >
            <VishIcon type="PIN" size={14} filled />
          </button>
        )}
      </div>
    );
  }
);
PinnedChip.displayName = 'PinnedChip';

interface GroupFolderProps {
  group: TabGroup;
  gTabs: BrowserTab[];
  viewMode: 'grid' | 'list';
  showPreviews: boolean;
  dragEnabled: boolean;
  isDarkTheme: boolean;
  selectMode: boolean;
  selectedIds: Set<number>;
  activeTabId: number;
  settledTabId: number | null;
  isSettled: boolean;
  onStartGroupPointer: (e: React.PointerEvent<HTMLDivElement>, params: GroupGestureParams) => void;
  onStartTabPointer: (e: React.PointerEvent<HTMLDivElement>, params: TabGestureParams) => void;
  onCardClick: (tab: BrowserTab) => void;
  onOpenTabMenu: (tabId: number) => void;
  onToggleCollapse: (groupId: string) => void;
  onOpenGroupMenu: (groupId: string) => void;
}

const GroupFolder = memo<GroupFolderProps>(
  ({
    group,
    gTabs,
    viewMode,
    showPreviews,
    dragEnabled,
    isDarkTheme,
    selectMode,
    selectedIds,
    activeTabId,
    settledTabId,
    isSettled,
    onStartGroupPointer,
    onStartTabPointer,
    onCardClick,
    onOpenTabMenu,
    onToggleCollapse,
    onOpenGroupMenu,
  }) => {
    const cardRef = useRef<HTMLElement | null>(null);
    const shellRef = useRef<HTMLDivElement | null>(null);
    const headerRef = useRef<HTMLDivElement | null>(null);
    const bgRef = useRef<HTMLDivElement | null>(null);

    // Ensure clean inline styles if restored via Undo
    useEffect(() => {
      if (cardRef.current) {
        cardRef.current.style.transform = '';
        cardRef.current.style.opacity = '';
        cardRef.current.classList.remove('tm-drag-origin', 'tm-card-holding', 'tm-drop-group', 'tm-flip-shift');
      }
      if (headerRef.current) {
        headerRef.current.style.transform = '';
        headerRef.current.style.opacity = '';
        headerRef.current.classList.remove('tm-springing');
      }
      if (bgRef.current) {
        bgRef.current.classList.remove('show-archive', 'show-delete');
      }
    }, [group.id]);

    return (
      <section
        ref={cardRef}
        data-group-drop-id={group.id}
        className={`rounded-[18px] border p-[10px] flex flex-col gap-[10px] transition-[border-color,box-shadow,opacity] duration-150 ${
          isSettled ? 'tm-card-settle' : ''
        }`}
        style={{
          backgroundColor: 'var(--tm-surface)',
          borderColor: 'var(--tm-border)',
        }}
      >
        <div ref={shellRef} className="relative rounded-[12px] overflow-hidden touch-pan-y">
          {/* Exact reference group swipe backdrop */}
          <div ref={bgRef} className="tm-group-swipe-bg">
            <span className="tm-swipe-action tm-swipe-action-left">
              <VishIcon type="ARCHIVE" size={16} />
              <span>Archive</span>
            </span>
            <span className="tm-swipe-action tm-swipe-action-right">
              <span>Delete</span>
              <VishIcon type="TRASH" size={16} />
            </span>
          </div>

          <div
            ref={headerRef}
            onPointerDown={(e) => {
              if (!headerRef.current || !shellRef.current || !cardRef.current) return;
              onStartGroupPointer(e, {
                group,
                tabCount: gTabs.length,
                headerEl: headerRef.current,
                shellEl: shellRef.current,
                bgEl: bgRef.current,
                cardEl: cardRef.current,
              });
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="relative z-10 rounded-[12px] flex items-center justify-between gap-[4px] py-[4px] px-[2px] select-none tm-no-callout touch-pan-y"
            style={{ backgroundColor: 'var(--tm-surface)', willChange: 'transform' }}
          >
            {!selectMode && dragEnabled && (
              <span
                data-drag-handle="group"
                aria-label="Drag folder"
                className="w-[22px] h-[26px] flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing touch-none rounded-[6px]"
                style={{ color: 'var(--tm-muted)' }}
              >
                <VishIcon type="DRAG_HANDLE" size={14} />
              </span>
            )}
            <button
              type="button"
              onClick={() => onToggleCollapse(group.id)}
              className="flex-1 min-w-0 flex items-center gap-[7px] text-left cursor-pointer"
            >
              <span className="w-[9px] h-[9px] rounded-full shrink-0" style={{ backgroundColor: group.color }} />
              <span className="text-[13px] font-semibold truncate" style={{ color: 'var(--tm-fg)' }}>
                {group.name}
              </span>
              <span
                className="text-[10.5px] font-semibold tabular-nums shrink-0 px-[6px] py-[1px] rounded-full border"
                style={{
                  color: 'var(--tm-muted)',
                  backgroundColor: 'var(--tm-surface-2)',
                  borderColor: 'var(--tm-border)',
                }}
              >
                {gTabs.length}
              </span>
              <VishIcon
                type="ARROW_DOWN"
                size={16}
                color="var(--tm-muted)"
                className={`transition-transform duration-200 ${group.collapsed ? '-rotate-90' : ''}`}
              />
            </button>
            <button
              type="button"
              data-group-menu="true"
              aria-label="Group options"
              onClick={(e) => {
                e.stopPropagation();
                onOpenGroupMenu(group.id);
              }}
              className="w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 cursor-pointer"
              style={{ color: 'var(--tm-muted)' }}
            >
              <VishIcon type="MORE_VERT" size={17} />
            </button>
          </div>
        </div>

        {!group.collapsed && (
          <div
            data-group-body={group.id}
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-[10px]'
                : 'flex flex-col gap-[7px]'
            }
          >
            {gTabs.length === 0 ? (
              <div className="col-span-full text-[12px] px-[6px] py-[10px]" style={{ color: 'var(--tm-muted)' }}>
                Empty folder — drag a tab here
              </div>
            ) : (
              gTabs.map((t) => (
                <TabCard
                  key={t.id}
                  tab={t}
                  containerKey={`group:${group.id}`}
                  viewMode={viewMode}
                  showPreviews={showPreviews}
                  dragEnabled={dragEnabled}
                  isDarkTheme={isDarkTheme}
                  selectMode={selectMode}
                  isSelected={selectedIds.has(t.id)}
                  isCurrent={t.id === activeTabId}
                  isSettled={settledTabId === t.id}
                  onStartTabPointer={onStartTabPointer}
                  onCardClick={onCardClick}
                  onOpenMenu={onOpenTabMenu}
                />
              ))
            )}
          </div>
        )}
      </section>
    );
  }
);
GroupFolder.displayName = 'GroupFolder';

export const TabManagerView: React.FC<TabManagerViewProps> = ({
  tabs,
  activeTabId,
  groups,
  archivedTabs,
  archivedGroups,
  settings,
  isDarkTheme,
  onSelectTab,
  onNewTab,
  onToggleViewMode,
  onOpenTabSettings,
  onDismiss,
  onTogglePinTab,
  onSetTabsPinned,
  onCreateGroup,
  onUpdateGroup,
  onToggleGroupCollapsed,
  onMoveTabsToGroup,
  onUngroupAll,
  onReorderTabs,
  onMoveTabIntoGroup,
  onReorderGroups,
  onDeleteTabWithUndo,
  onDeleteTabsBulkWithUndo,
  onArchiveTabsWithUndo,
  onCloseAllInMode,
  onDeleteGroupWithUndo,
  onArchiveGroupWithUndo,
  onRestoreArchivedTab,
  onDeleteArchivedTab,
  onRestoreArchivedGroup,
  onDeleteArchivedGroup,
  onClearAllArchive,
}) => {
  const activeTab = useMemo(() => tabs.find((t) => t.id === activeTabId), [tabs, activeTabId]);

  const [mode, setMode] = useState<'normal' | 'incognito'>(() => {
    if (settings.tabRememberMode) {
      try {
        const saved = window.localStorage.getItem('breeze_browser_v1_tab_mgr_mode');
        if (saved === 'incognito' || saved === 'normal') return saved;
      } catch {
        // ignore
      }
    }
    return activeTab?.isIncognito ? 'incognito' : 'normal';
  });

  useEffect(() => {
    if (settings.tabRememberMode) {
      try {
        window.localStorage.setItem('breeze_browser_v1_tab_mgr_mode', mode);
      } catch {
        // ignore
      }
    }
  }, [mode, settings.tabRememberMode]);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [sheet, setSheet] = useState<SheetState>({ kind: 'none' });
  const [groupNameInput, setGroupNameInput] = useState('');
  const [groupColorInput, setGroupColorInput] = useState(TAB_GROUP_COLORS[1].hex);

  // Toast with optional undo
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastUndoFn, setToastUndoFn] = useState<(() => void) | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (msg: string, undo?: (() => void) | null) => {
      const canUndo = Boolean(undo && (settings.showUndoCloseToast || mode === 'normal'));
      setToastMsg(msg);
      setToastUndoFn(canUndo && undo ? () => undo : null);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(
        () => {
          setToastMsg(null);
          setToastUndoFn(null);
        },
        canUndo ? 3800 : 1800
      );
    },
    [mode, settings.showUndoCloseToast]
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Settle pulse after drop commits
  const [settledTabId, setSettledTabId] = useState<number | null>(null);
  const [settledGroupId, setSettledGroupId] = useState<string | null>(null);
  const suppressClickRef = useRef(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLElement | null>(null);
  const activeGhostRef = useRef<HTMLDivElement | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const triggerSettleTab = useCallback((id: number) => {
    setSettledTabId(id);
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => setSettledTabId(null), 320);
  }, []);

  const triggerSettleGroup = useCallback((id: string) => {
    setSettledGroupId(id);
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => setSettledGroupId(null), 320);
  }, []);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      if (activeGhostRef.current?.parentNode) {
        activeGhostRef.current.parentNode.removeChild(activeGhostRef.current);
        activeGhostRef.current = null;
      }
      if (scrollRef.current) {
        scrollRef.current.style.overflowY = '';
        scrollRef.current.style.touchAction = '';
      }
      document.body.style.touchAction = '';
    };
  }, []);

  const isInc = mode === 'incognito';
  const viewMode = settings.tabViewMode;

  const normalCount = useMemo(() => tabs.filter((t) => !t.isIncognito).length, [tabs]);
  const incognitoCount = useMemo(() => tabs.filter((t) => t.isIncognito).length, [tabs]);
  const modeTabs = useMemo(() => tabs.filter((t) => t.isIncognito === isInc), [tabs, isInc]);
  const modeGroups = useMemo(() => groups.filter((g) => g.incognito === isInc), [groups, isInc]);
  const pinnedTabs = useMemo(
    () => (settings.tabShowPinnedStrip ? modeTabs.filter((t) => Boolean(t.pinned)) : []),
    [modeTabs, settings.tabShowPinnedStrip]
  );
  const ungroupedOpenTabs = useMemo(
    () =>
      modeTabs.filter(
        (t) =>
          (!settings.tabShowPinnedStrip || !t.pinned) &&
          (!t.groupId || !modeGroups.some((g) => g.id === t.groupId))
      ),
    [modeTabs, modeGroups, settings.tabShowPinnedStrip]
  );

  const tabsByGroup = useMemo(() => {
    const map = new Map<string, BrowserTab[]>();
    for (const g of modeGroups) {
      map.set(
        g.id,
        modeTabs.filter((t) => (!settings.tabShowPinnedStrip || !t.pinned) && t.groupId === g.id)
      );
    }
    return map;
  }, [modeGroups, modeTabs, settings.tabShowPinnedStrip]);

  const archiveTotal = archivedTabs.length + archivedGroups.length;

  // Prune stale selected IDs if tabs changed
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const valid = new Set(modeTabs.map((t) => t.id));
      let changed = false;
      const next = new Set<number>();
      prev.forEach((id) => {
        if (valid.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [modeTabs]);

  // Escape key closes sheet first, otherwise exits select mode or dismisses tab manager
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sheet.kind !== 'none') setSheet({ kind: 'none' });
        else if (selectMode) {
          setSelectMode(false);
          setSelectedIds(new Set());
        } else {
          onDismiss();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss, selectMode, sheet.kind]);

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
  }, []);

  const switchMode = useCallback(
    (next: 'normal' | 'incognito') => {
      if (next === mode) return;
      setMode(next);
      exitSelectMode();
    },
    [mode, exitSelectMode]
  );

  const toggleSelectId = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const openGroupEditor = (existing: TabGroup | null, tabIds: number[]) => {
    setGroupNameInput(existing?.name ?? '');
    setGroupColorInput(existing?.color ?? TAB_GROUP_COLORS[1].hex);
    setSheet({ kind: 'group_editor', existing, tabIds });
  };

  const selectedList = useMemo(
    () => modeTabs.filter((t) => selectedIds.has(t.id)),
    [modeTabs, selectedIds]
  );
  const allSelected = modeTabs.length > 0 && selectedList.length === modeTabs.length;
  const allSelPinned = selectedList.length > 0 && selectedList.every((t) => Boolean(t.pinned));

  // Keep latest callbacks/flags in refs so pointer handlers never recreate and never trigger re-renders
  const latestRef = useRef({
    selectMode,
    isInc,
    isDarkTheme,
    tabDragEnabled: settings.tabDragEnabled,
    tabSwipeEnabled: settings.tabSwipeEnabled,
    onReorderTabs,
    onMoveTabIntoGroup,
    onReorderGroups,
    onArchiveTabsWithUndo,
    onDeleteTabWithUndo,
    onArchiveGroupWithUndo,
    onDeleteGroupWithUndo,
    triggerSettleTab,
    triggerSettleGroup,
    showToast,
    onSelectTab,
    toggleSelectId,
    onTogglePinTab,
    onToggleGroupCollapsed,
  });
  latestRef.current = {
    selectMode,
    isInc,
    isDarkTheme,
    tabDragEnabled: settings.tabDragEnabled,
    tabSwipeEnabled: settings.tabSwipeEnabled,
    onReorderTabs,
    onMoveTabIntoGroup,
    onReorderGroups,
    onArchiveTabsWithUndo,
    onDeleteTabWithUndo,
    onArchiveGroupWithUndo,
    onDeleteGroupWithUndo,
    triggerSettleTab,
    triggerSettleGroup,
    showToast,
    onSelectTab,
    toggleSelectId,
    onTogglePinTab,
    onToggleGroupCollapsed,
  };

  // Stable card callbacks so React.memo prevents unneeded churn
  const handleCardClick = useCallback((tab: BrowserTab) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (latestRef.current.selectMode) latestRef.current.toggleSelectId(tab.id);
    else latestRef.current.onSelectTab(tab.id);
  }, []);

  const handleOpenTabMenu = useCallback((tabId: number) => {
    setSheet({ kind: 'tab_menu', tabId });
  }, []);

  const handleUnpinTab = useCallback((tab: BrowserTab) => {
    latestRef.current.onTogglePinTab(tab.id);
    latestRef.current.showToast(`Unpinned "${tab.title}"`);
  }, []);

  const handleToggleCollapse = useCallback((groupId: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    latestRef.current.onToggleGroupCollapsed(groupId);
  }, []);

  const handleOpenGroupMenu = useCallback((groupId: string) => {
    setSheet({ kind: 'group_menu', groupId });
  }, []);

  // Zero-re-render pointer gesture engine for tabs (exact swipe L/R + live FLIP sibling drag)
  const handleStartTabPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, params: TabGestureParams) => {
      const cfg = latestRef.current;
      if (cfg.selectMode) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement;
      if (target.closest('button')) return;

      const { tab, containerKey, allowSwipe, cardEl, shellEl, bgEl } = params;
      const isHandle = Boolean(target.closest('[data-drag-handle="tab"]'));
      if (!isHandle && !cfg.tabDragEnabled && !(allowSwipe && cfg.tabSwipeEnabled)) {
        return;
      }

      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      let gesture: 'pending' | 'dragging' | 'swiping' | null = 'pending';
      let holdTimer: number | null = null;
      let ghost: HTMLDivElement | null = null;
      let offsetX = 0;
      let offsetY = 0;

      // FLIP snapshots (computed once when drag begins, never mutating while dragging!)
      let siblingSnaps: RectSnapshot[] = [];
      let originIdx = -1;
      let currentTargetIdx = -1;
      let otherContainerTabs: RectSnapshot[] = [];
      let groupDropSnaps: RectSnapshot[] = [];
      let crossDropTabId: number | null = null;
      let crossDropGroupId: string | null = null;
      let activeHighlightedEl: HTMLElement | null = null;

      const clearCrossHighlight = () => {
        if (activeHighlightedEl) {
          activeHighlightedEl.classList.remove('tm-drop-tab', 'tm-drop-group');
          activeHighlightedEl = null;
        }
        crossDropTabId = null;
        crossDropGroupId = null;
      };

      const startDrag = (clientX: number, clientY: number) => {
        if (!latestRef.current.tabDragEnabled || gesture === 'dragging') return;
        gesture = 'dragging';
        if (holdTimer !== null) {
          window.clearTimeout(holdTimer);
          holdTimer = null;
        }
        cardEl.classList.remove('tm-card-holding', 'tm-springing', 'tm-card-settle');

        // Lock scrolling while dragging
        if (scrollRef.current) {
          scrollRef.current.style.overflowY = 'hidden';
          scrollRef.current.style.touchAction = 'none';
        }
        document.body.style.touchAction = 'none';

        // Snapshot sibling outer shells in the same container
        const root = rootRef.current;
        if (root) {
          const allShells = Array.from(
            root.querySelectorAll<HTMLElement>('[data-tab-shell]')
          );
          siblingSnaps = [];
          otherContainerTabs = [];
          for (const el of allShells) {
            const cKey = el.dataset.tabContainer || '';
            const idStr = el.dataset.tabShell || '';
            const rect = el.getBoundingClientRect();
            if (cKey === containerKey) {
              if (idStr === String(tab.id)) originIdx = siblingSnaps.length;
              siblingSnaps.push({ id: idStr, el, rect });
            } else {
              otherContainerTabs.push({ id: idStr, el, rect });
            }
          }
          currentTargetIdx = originIdx;

          // Snapshot all group folders for drop-into-folder feedback
          const ownGroupId = containerKey.startsWith('group:') ? containerKey.slice(6) : null;
          groupDropSnaps = Array.from(
            root.querySelectorAll<HTMLElement>('[data-group-drop-id]')
          )
            .filter((el) => el.dataset.groupDropId && el.dataset.groupDropId !== ownGroupId)
            .map((el) => ({
              id: el.dataset.groupDropId || '',
              el,
              rect: el.getBoundingClientRect(),
            }));
        }

        // Create floating ghost clone of the dragged card/chip
        const rect = cardEl.getBoundingClientRect();
        ghost = cardEl.cloneNode(true) as HTMLDivElement;
        ghost.classList.remove('tm-card-holding', 'tm-card-settle', 'tm-drag-origin', 'tm-drop-tab');
        ghost.classList.add('tm-drag-ghost');
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        offsetX = clientX - rect.left;
        offsetY = clientY - rect.top;
        ghost.style.transform = `translate3d(${clientX - offsetX}px, ${clientY - offsetY}px, 0) scale(1.04) rotate(1.2deg)`;
        document.body.appendChild(ghost);
        activeGhostRef.current = ghost;

        cardEl.classList.add('tm-drag-origin');
        try {
          navigator.vibrate?.(18);
        } catch {
          // ignore
        }
        try {
          cardEl.setPointerCapture(pointerId);
        } catch {
          // ignore
        }
      };

      const onTouchMoveBlock = (ev: TouchEvent) => {
        if (gesture === 'dragging' || gesture === 'swiping') {
          if (ev.cancelable) ev.preventDefault();
        }
      };

      const cleanup = (keepGhost = false) => {
        if (holdTimer !== null) {
          window.clearTimeout(holdTimer);
          holdTimer = null;
        }
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        window.removeEventListener('touchmove', onTouchMoveBlock);
        try {
          cardEl.releasePointerCapture(pointerId);
        } catch {
          // ignore
        }
        if (scrollRef.current) {
          scrollRef.current.style.overflowY = '';
          scrollRef.current.style.touchAction = '';
        }
        document.body.style.touchAction = '';
        cardEl.classList.remove('tm-card-holding', 'tm-drag-origin');
        clearSiblingShifts(siblingSnaps);
        clearCrossHighlight();
        if (!keepGhost && ghost && ghost.parentNode) {
          ghost.parentNode.removeChild(ghost);
          if (activeGhostRef.current === ghost) activeGhostRef.current = null;
          ghost = null;
        }
        gesture = null;
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId || !gesture) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;

        if (gesture === 'pending') {
          if (Math.abs(dy) > CANCEL_MOVE_PX && Math.abs(dy) >= Math.abs(dx)) {
            cleanup();
            return;
          }
          if (
            allowSwipe &&
            latestRef.current.tabSwipeEnabled &&
            Math.abs(dx) > CANCEL_MOVE_PX &&
            Math.abs(dx) > Math.abs(dy)
          ) {
            if (holdTimer !== null) {
              window.clearTimeout(holdTimer);
              holdTimer = null;
            }
            cardEl.classList.remove('tm-card-holding');
            gesture = 'swiping';
            cardEl.classList.remove('tm-springing');
            if (scrollRef.current) {
              scrollRef.current.style.overflowY = 'hidden';
              scrollRef.current.style.touchAction = 'none';
            }
            try {
              cardEl.setPointerCapture(pointerId);
            } catch {
              // ignore
            }
          }
        }

        if (gesture === 'dragging' && ghost) {
          if (ev.cancelable) ev.preventDefault();
          ghost.style.transform = `translate3d(${ev.clientX - offsetX}px, ${ev.clientY - offsetY}px, 0) scale(1.04) rotate(1.2deg)`;

          // 1. Check same-container sibling slots first (live FLIP displacement!)
          const slotIdx = findTargetSlotIndex(siblingSnaps, ev.clientX, ev.clientY, 12);
          if (slotIdx >= 0 && originIdx >= 0) {
            clearCrossHighlight();
            if (slotIdx !== currentTargetIdx) {
              currentTargetIdx = slotIdx;
              applySiblingShifts(siblingSnaps, originIdx, slotIdx);
            }
            return;
          }

          // 2. Check tabs inside OTHER containers (pinned <-> group <-> ungrouped)
          for (const other of otherContainerTabs) {
            if (isPointInsideRect(other.rect, ev.clientX, ev.clientY, 6)) {
              const targetId = Number(other.id);
              if (Number.isFinite(targetId) && targetId !== tab.id) {
                if (currentTargetIdx !== originIdx) {
                  currentTargetIdx = originIdx;
                  applySiblingShifts(siblingSnaps, originIdx, originIdx);
                }
                const innerCard =
                  (other.el.querySelector('[data-tab-id]') as HTMLElement | null) || other.el;
                if (activeHighlightedEl !== innerCard) {
                  clearCrossHighlight();
                  activeHighlightedEl = innerCard;
                  innerCard.classList.add('tm-drop-tab');
                }
                crossDropTabId = targetId;
                crossDropGroupId = null;
                return;
              }
            }
          }

          // 3. Check dropping onto another group folder card
          for (const grp of groupDropSnaps) {
            if (isPointInsideRect(grp.rect, ev.clientX, ev.clientY, 4)) {
              if (currentTargetIdx !== originIdx) {
                currentTargetIdx = originIdx;
                applySiblingShifts(siblingSnaps, originIdx, originIdx);
              }
              if (activeHighlightedEl !== grp.el) {
                clearCrossHighlight();
                activeHighlightedEl = grp.el;
                grp.el.classList.add('tm-drop-group');
              }
              crossDropTabId = null;
              crossDropGroupId = grp.id;
              return;
            }
          }

          // Pointer outside all drop zones — smoothly return siblings to original slots
          clearCrossHighlight();
          if (currentTargetIdx !== originIdx) {
            currentTargetIdx = originIdx;
            applySiblingShifts(siblingSnaps, originIdx, originIdx);
          }
          return;
        }

        if (gesture === 'swiping') {
          if (ev.cancelable) ev.preventDefault();
          cardEl.style.transform = `translate3d(${dx}px, 0, 0)`;
          if (bgEl) {
            if (dx > 12) {
              bgEl.classList.add('show-archive');
              bgEl.classList.remove('show-delete');
            } else if (dx < -12) {
              bgEl.classList.add('show-delete');
              bgEl.classList.remove('show-archive');
            } else {
              bgEl.classList.remove('show-archive', 'show-delete');
            }
          }
        }
      };

      const onEnd = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const dx = ev.clientX - startX;
        const finishedGesture = gesture;

        if (finishedGesture === 'dragging') {
          const finalCrossTab = crossDropTabId;
          const finalCrossGroup = crossDropGroupId;
          const didSiblingReorder =
            originIdx >= 0 && currentTargetIdx >= 0 && currentTargetIdx !== originIdx;
          const finalSiblingTargetId = didSiblingReorder
            ? Number(siblingSnaps[currentTargetIdx].id)
            : null;
          const landingRect = didSiblingReorder
            ? siblingSnaps[currentTargetIdx].rect
            : originIdx >= 0
              ? siblingSnaps[originIdx].rect
              : null;

          // Capture ghost before cleanup so we can smoothly glide it home
          const dyingGhost = ghost;
          cleanup(Boolean(dyingGhost && landingRect && !finalCrossTab && !finalCrossGroup));

          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 160);

          if (dyingGhost && landingRect && !finalCrossTab && !finalCrossGroup) {
            dyingGhost.style.transition =
              'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease';
            dyingGhost.style.transform = `translate3d(${landingRect.left}px, ${landingRect.top}px, 0) scale(1)`;
            dyingGhost.style.opacity = '0';
            window.setTimeout(() => {
              if (dyingGhost.parentNode) dyingGhost.parentNode.removeChild(dyingGhost);
              if (activeGhostRef.current === dyingGhost) activeGhostRef.current = null;
            }, 170);
          } else if (dyingGhost && dyingGhost.parentNode) {
            dyingGhost.parentNode.removeChild(dyingGhost);
            if (activeGhostRef.current === dyingGhost) activeGhostRef.current = null;
          }

          if (finalSiblingTargetId !== null && finalSiblingTargetId !== tab.id) {
            latestRef.current.onReorderTabs(tab.id, finalSiblingTargetId);
            latestRef.current.triggerSettleTab(tab.id);
            latestRef.current.showToast('Tab reordered');
          } else if (finalCrossTab !== null && finalCrossTab !== tab.id) {
            latestRef.current.onReorderTabs(tab.id, finalCrossTab);
            latestRef.current.triggerSettleTab(tab.id);
            latestRef.current.showToast('Tab moved');
          } else if (finalCrossGroup) {
            latestRef.current.onMoveTabIntoGroup(tab.id, finalCrossGroup);
            latestRef.current.triggerSettleTab(tab.id);
            latestRef.current.showToast('Moved to folder');
          } else {
            latestRef.current.triggerSettleTab(tab.id);
          }
          return;
        }

        if (finishedGesture === 'swiping') {
          const width = (shellEl || cardEl).getBoundingClientRect().width || 220;
          const threshold = Math.max(82, width * 0.32);
          cleanup();

          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 160);

          if (Math.abs(dx) >= threshold) {
            const dir = dx > 0 ? 1 : -1;
            cardEl.classList.add('tm-springing');
            cardEl.style.transform = `translate3d(${dir * (width + 60)}px, 0, 0)`;
            cardEl.style.opacity = '0';
            window.setTimeout(() => {
              if (dir > 0) {
                const undo = latestRef.current.onArchiveTabsWithUndo([tab.id]);
                latestRef.current.showToast(`Archived "${tab.title}"`, undo);
              } else {
                const undo = latestRef.current.onDeleteTabWithUndo(tab.id);
                latestRef.current.showToast(
                  `Closed "${tab.title}"`,
                  tab.isIncognito ? null : undo
                );
              }
            }, 190);
          } else {
            cardEl.classList.add('tm-springing');
            cardEl.style.transform = 'translate3d(0, 0, 0)';
            if (bgEl) bgEl.classList.remove('show-archive', 'show-delete');
          }
          return;
        }

        cleanup();
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
      window.addEventListener('touchmove', onTouchMoveBlock, { passive: false });

      if (isHandle && cfg.tabDragEnabled) {
        if (e.cancelable) e.preventDefault();
        startDrag(e.clientX, e.clientY);
      } else if (cfg.tabDragEnabled) {
        cardEl.classList.add('tm-card-holding');
        holdTimer = window.setTimeout(() => {
          if (gesture === 'pending') startDrag(startX, startY);
        }, HOLD_MS);
      }
    },
    []
  );

  // Zero-re-render pointer gesture engine for group folders (exact swipe L/R + live FLIP folder drag)
  const handleStartGroupPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, params: GroupGestureParams) => {
      const cfg = latestRef.current;
      if (cfg.selectMode) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement;
      if (target.closest('[data-group-menu="true"]')) return;

      const { group, tabCount, headerEl, shellEl, bgEl, cardEl } = params;
      const isHandle = Boolean(target.closest('[data-drag-handle="group"]'));
      if (!isHandle && !cfg.tabDragEnabled && !cfg.tabSwipeEnabled) return;

      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      let gesture: 'pending' | 'dragging' | 'swiping' | null = 'pending';
      let holdTimer: number | null = null;
      let ghost: HTMLDivElement | null = null;
      let offsetX = 0;
      let offsetY = 0;
      let groupSnaps: RectSnapshot[] = [];
      let originIdx = -1;
      let currentTargetIdx = -1;

      const startDrag = (clientX: number, clientY: number) => {
        if (!latestRef.current.tabDragEnabled || gesture === 'dragging') return;
        gesture = 'dragging';
        if (holdTimer !== null) {
          window.clearTimeout(holdTimer);
          holdTimer = null;
        }
        cardEl.classList.remove('tm-card-holding', 'tm-card-settle');

        if (scrollRef.current) {
          scrollRef.current.style.overflowY = 'hidden';
          scrollRef.current.style.touchAction = 'none';
        }
        document.body.style.touchAction = 'none';

        // Snapshot all group folders for live FLIP sibling displacement
        const root = rootRef.current;
        if (root) {
          const allGroups = Array.from(
            root.querySelectorAll<HTMLElement>('[data-group-drop-id]')
          );
          groupSnaps = [];
          for (const el of allGroups) {
            const gId = el.dataset.groupDropId || '';
            if (gId === group.id) originIdx = groupSnaps.length;
            groupSnaps.push({ id: gId, el, rect: el.getBoundingClientRect() });
          }
          currentTargetIdx = originIdx;
        }

        const rect = headerEl.getBoundingClientRect();
        ghost = document.createElement('div');
        ghost.classList.add('tm-drag-ghost');
        ghost.style.width = `${Math.min(rect.width, 320)}px`;
        ghost.style.padding = '9px 13px';
        ghost.style.borderRadius = '14px';
        ghost.style.display = 'flex';
        ghost.style.alignItems = 'center';
        ghost.style.gap = '8px';
        ghost.style.backgroundColor = latestRef.current.isInc
          ? '#261640'
          : latestRef.current.isDarkTheme
            ? '#252632'
            : '#ffffff';
        ghost.style.border = `1.5px solid ${group.color}`;
        ghost.style.color = latestRef.current.isInc
          ? '#f6f1ff'
          : latestRef.current.isDarkTheme
            ? '#f0f0f5'
            : '#181a24';
        ghost.style.fontSize = '13px';
        ghost.style.fontWeight = '600';

        const dot = document.createElement('span');
        dot.style.width = '9px';
        dot.style.height = '9px';
        dot.style.borderRadius = '999px';
        dot.style.backgroundColor = group.color;
        const nameSpan = document.createElement('span');
        nameSpan.textContent = group.name;
        nameSpan.style.flex = '1';
        nameSpan.style.overflow = 'hidden';
        nameSpan.style.textOverflow = 'ellipsis';
        nameSpan.style.whiteSpace = 'nowrap';
        const cntSpan = document.createElement('span');
        cntSpan.textContent = String(tabCount);
        cntSpan.style.opacity = '0.7';
        cntSpan.style.fontSize = '11px';
        ghost.append(dot, nameSpan, cntSpan);

        offsetX = Math.min(clientX - rect.left, rect.width - 20);
        offsetY = clientY - rect.top;
        ghost.style.transform = `translate3d(${clientX - offsetX}px, ${clientY - offsetY}px, 0) scale(1.03)`;
        document.body.appendChild(ghost);
        activeGhostRef.current = ghost;

        cardEl.classList.add('tm-drag-origin');
        try {
          navigator.vibrate?.(20);
        } catch {
          // ignore
        }
        try {
          headerEl.setPointerCapture(pointerId);
        } catch {
          // ignore
        }
      };

      const onTouchMoveBlock = (ev: TouchEvent) => {
        if (gesture === 'dragging' || gesture === 'swiping') {
          if (ev.cancelable) ev.preventDefault();
        }
      };

      const cleanup = () => {
        if (holdTimer !== null) {
          window.clearTimeout(holdTimer);
          holdTimer = null;
        }
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        window.removeEventListener('touchmove', onTouchMoveBlock);
        try {
          headerEl.releasePointerCapture(pointerId);
        } catch {
          // ignore
        }
        if (scrollRef.current) {
          scrollRef.current.style.overflowY = '';
          scrollRef.current.style.touchAction = '';
        }
        document.body.style.touchAction = '';
        cardEl.classList.remove('tm-card-holding', 'tm-drag-origin');
        clearSiblingShifts(groupSnaps);
        if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
        if (activeGhostRef.current === ghost) activeGhostRef.current = null;
        ghost = null;
        gesture = null;
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId || !gesture) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;

        if (gesture === 'pending') {
          if (Math.abs(dy) > CANCEL_MOVE_PX && Math.abs(dy) >= Math.abs(dx)) {
            cleanup();
            return;
          }
          if (
            latestRef.current.tabSwipeEnabled &&
            Math.abs(dx) > CANCEL_MOVE_PX &&
            Math.abs(dx) > Math.abs(dy)
          ) {
            if (holdTimer !== null) {
              window.clearTimeout(holdTimer);
              holdTimer = null;
            }
            cardEl.classList.remove('tm-card-holding');
            gesture = 'swiping';
            headerEl.classList.remove('tm-springing');
            if (scrollRef.current) {
              scrollRef.current.style.overflowY = 'hidden';
              scrollRef.current.style.touchAction = 'none';
            }
            try {
              headerEl.setPointerCapture(pointerId);
            } catch {
              // ignore
            }
          }
        }

        if (gesture === 'dragging' && ghost) {
          if (ev.cancelable) ev.preventDefault();
          ghost.style.transform = `translate3d(${ev.clientX - offsetX}px, ${ev.clientY - offsetY}px, 0) scale(1.03)`;
          const slotIdx = findTargetSlotIndex(groupSnaps, ev.clientX, ev.clientY, 12);
          if (slotIdx >= 0 && originIdx >= 0 && slotIdx !== currentTargetIdx) {
            currentTargetIdx = slotIdx;
            applySiblingShifts(groupSnaps, originIdx, slotIdx);
          }
          return;
        }

        if (gesture === 'swiping') {
          if (ev.cancelable) ev.preventDefault();
          headerEl.style.transform = `translate3d(${dx}px, 0, 0)`;
          if (bgEl) {
            if (dx > 12) {
              bgEl.classList.add('show-archive');
              bgEl.classList.remove('show-delete');
            } else if (dx < -12) {
              bgEl.classList.add('show-delete');
              bgEl.classList.remove('show-archive');
            } else {
              bgEl.classList.remove('show-archive', 'show-delete');
            }
          }
        }
      };

      const onEnd = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const dx = ev.clientX - startX;
        const finished = gesture;

        if (finished === 'dragging') {
          const didReorder =
            originIdx >= 0 && currentTargetIdx >= 0 && currentTargetIdx !== originIdx;
          const targetGrpId = didReorder ? groupSnaps[currentTargetIdx].id : null;
          cleanup();
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 160);
          if (targetGrpId && targetGrpId !== group.id) {
            latestRef.current.onReorderGroups(group.id, targetGrpId);
            latestRef.current.triggerSettleGroup(group.id);
            latestRef.current.showToast('Folder reordered');
          } else {
            latestRef.current.triggerSettleGroup(group.id);
          }
          return;
        }

        if (finished === 'swiping') {
          const width = (shellEl || headerEl).getBoundingClientRect().width || 300;
          const threshold = Math.max(88, width * 0.32);
          cleanup();
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 160);

          if (Math.abs(dx) >= threshold) {
            const dir = dx > 0 ? 1 : -1;
            headerEl.classList.add('tm-springing');
            headerEl.style.transform = `translate3d(${dir * (width + 60)}px, 0, 0)`;
            headerEl.style.opacity = '0';
            window.setTimeout(() => {
              if (dir > 0) {
                const undo = latestRef.current.onArchiveGroupWithUndo(group.id);
                latestRef.current.showToast(`Archived folder "${group.name}"`, undo);
              } else {
                const undo = latestRef.current.onDeleteGroupWithUndo(group.id);
                latestRef.current.showToast(`Deleted folder "${group.name}"`, undo);
              }
            }, 190);
          } else {
            headerEl.classList.add('tm-springing');
            headerEl.style.transform = 'translate3d(0, 0, 0)';
            if (bgEl) bgEl.classList.remove('show-archive', 'show-delete');
          }
          return;
        }

        cleanup();
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
      window.addEventListener('touchmove', onTouchMoveBlock, { passive: false });

      if (isHandle && cfg.tabDragEnabled) {
        if (e.cancelable) e.preventDefault();
        startDrag(e.clientX, e.clientY);
      } else if (cfg.tabDragEnabled) {
        cardEl.classList.add('tm-card-holding');
        holdTimer = window.setTimeout(() => {
          if (gesture === 'pending') startDrag(startX, startY);
        }, HOLD_MS);
      }
    },
    []
  );

  // Theme tokens: live Breeze theme for Normal mode, official Incognito logo violet palette for Incognito
  const palette: React.CSSProperties = isInc
    ? ({
        '--tm-bg': '#130b20',
        '--tm-surface': '#1c102e',
        '--tm-surface-2': '#261640',
        '--tm-hover': '#311d52',
        '--tm-border': 'rgba(192, 132, 252, 0.2)',
        '--tm-border-strong': 'rgba(192, 132, 252, 0.36)',
        '--tm-fg': '#f6f1ff',
        '--tm-muted': '#bcaad9',
        '--tm-accent': '#c084fc',
        '--tm-accent-soft': 'rgba(168, 85, 247, 0.22)',
        '--tm-accent-fg': '#130b20',
        '--tm-danger': '#fb7185',
        '--tm-danger-bg': 'rgba(244, 63, 94, 0.2)',
        '--tm-archive': '#22d3ee',
        '--tm-archive-bg': 'rgba(34, 211, 238, 0.16)',
        '--tm-dock': 'rgba(28, 16, 46, 0.94)',
        '--tm-preview': '#160d26',
        '--tm-preview-line': 'rgba(192, 132, 252, 0.2)',
        '--tm-favicon-bg': 'rgba(168, 85, 247, 0.22)',
        '--tm-favicon-fg': '#e9d5ff',
      } as React.CSSProperties)
    : ({
        '--tm-bg': 'var(--breeze-bg)',
        '--tm-surface': 'var(--vish-surface)',
        '--tm-surface-2': isDarkTheme ? 'var(--vish-surface-variant)' : '#ffffff',
        '--tm-hover': 'var(--breeze-hover)',
        '--tm-border': 'var(--breeze-border)',
        '--tm-border-strong': 'var(--vish-outline)',
        '--tm-fg': 'var(--vish-on-surface)',
        '--tm-muted': 'var(--vish-on-surface-variant)',
        '--tm-accent': 'var(--vish-primary)',
        '--tm-accent-soft': 'var(--vish-primary-soft)',
        '--tm-accent-fg': 'var(--vish-on-primary)',
        '--tm-danger': 'var(--breeze-danger)',
        '--tm-danger-bg': 'var(--breeze-danger-bg)',
        '--tm-archive': isDarkTheme ? '#2dd4bf' : '#0d9488',
        '--tm-archive-bg': isDarkTheme ? 'rgba(20, 184, 166, 0.18)' : 'rgba(13, 148, 136, 0.14)',
        '--tm-dock': 'var(--breeze-capsule-bg)',
        '--tm-preview': isDarkTheme ? 'rgba(0,0,0,0.28)' : 'var(--vish-surface-variant)',
        '--tm-preview-line': isDarkTheme ? 'rgba(255,255,255,0.09)' : 'rgba(24,26,36,0.1)',
        '--tm-favicon-bg': 'var(--vish-primary-soft)',
        '--tm-favicon-fg': 'var(--vish-primary)',
      } as React.CSSProperties);

  const activeMenuTab =
    sheet.kind === 'tab_menu' ? tabs.find((t) => t.id === sheet.tabId) ?? null : null;
  const activeMenuGroup =
    sheet.kind === 'group_menu' ? groups.find((g) => g.id === sheet.groupId) ?? null : null;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex flex-col vish-fade-in"
      style={{
        ...palette,
        backgroundColor: 'var(--tm-bg)',
        backgroundImage: isInc
          ? 'radial-gradient(ellipse 90% 50% at 50% 0%, rgba(168, 85, 247, 0.22) 0%, rgba(99, 102, 241, 0.08) 45%, transparent 80%)'
          : 'none',
        color: 'var(--tm-fg)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Tab Manager"
    >
      {/* Sticky Compact Top Header Bar (no duplicate theme toggle) */}
      <header
        className="shrink-0 z-20 border-b px-[12px] py-[8px]"
        style={{
          backgroundColor: isInc ? 'rgba(19, 11, 32, 0.88)' : 'var(--tm-bg)',
          borderColor: 'var(--tm-border)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <div className="max-w-[720px] md:max-w-[980px] xl:max-w-[1260px] mx-auto flex items-center justify-between gap-[6px]">
          <div
            className="inline-flex items-center p-[2px] rounded-full border gap-[2px] shrink-0"
            style={{
              backgroundColor: 'var(--tm-surface)',
              borderColor: 'var(--tm-border)',
            }}
            role="tablist"
            aria-label="Tab mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isInc}
              onClick={() => switchMode('normal')}
              className="inline-flex items-center gap-[5px] h-[28px] px-[10px] rounded-full text-[12px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: !isInc ? 'var(--tm-surface-2)' : 'transparent',
                color: !isInc ? 'var(--tm-fg)' : 'var(--tm-muted)',
                border: !isInc ? '1px solid var(--tm-border)' : '1px solid transparent',
              }}
            >
              <span>Tabs</span>
              <span className="text-[10.5px] opacity-75 tabular-nums">{normalCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isInc}
              onClick={() => switchMode('incognito')}
              className="inline-flex items-center gap-[5px] h-[28px] px-[10px] rounded-full text-[12px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: isInc ? 'var(--tm-surface-2)' : 'transparent',
                color: isInc ? '#f3e8ff' : 'var(--tm-muted)',
                border: isInc ? '1px solid rgba(192, 132, 252, 0.5)' : '1px solid transparent',
              }}
            >
              <span>Incognito</span>
              <span className="text-[10.5px] opacity-75 tabular-nums">{incognitoCount}</span>
            </button>
          </div>

          <div className="flex items-center gap-[2px] shrink-0">
            <button
              type="button"
              aria-pressed={selectMode}
              onClick={() =>
                selectMode ? exitSelectMode() : (setSelectMode(true), setSelectedIds(new Set()))
              }
              className="inline-flex items-center gap-[4px] h-[30px] px-[10px] rounded-full border text-[11.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: selectMode ? 'var(--tm-accent)' : 'var(--tm-surface)',
                borderColor: selectMode ? 'var(--tm-accent)' : 'var(--tm-border)',
                color: selectMode ? 'var(--tm-accent-fg)' : 'var(--tm-fg)',
              }}
            >
              <VishIcon type={selectMode ? 'CHECK' : 'SELECT_CHECK'} size={14} />
              <span>{selectMode ? 'Done' : 'Select'}</span>
            </button>

            <button
              type="button"
              title={viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
              aria-label="Toggle view"
              onClick={() => onToggleViewMode(viewMode === 'grid' ? 'list' : 'grid')}
              className="w-[30px] h-[30px] rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
              style={{ color: 'var(--tm-muted)' }}
            >
              <VishIcon type={viewMode === 'grid' ? 'LIST_VIEW' : 'TOOLS'} size={19} />
            </button>

            <button
              type="button"
              title="Archived tabs"
              aria-label="Archived tabs"
              onClick={() => setSheet({ kind: 'archive' })}
              className="relative w-[30px] h-[30px] rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
              style={{ color: 'var(--tm-muted)' }}
            >
              <VishIcon type="ARCHIVE" size={19} />
              {archiveTotal > 0 && (
                <span
                  className="absolute top-[2px] right-[2px] min-w-[14px] h-[14px] px-[3px] rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums"
                  style={{ backgroundColor: 'var(--tm-accent)', color: 'var(--tm-accent-fg)' }}
                >
                  {archiveTotal > 99 ? '99+' : archiveTotal}
                </span>
              )}
            </button>

            <button
              type="button"
              title="More options"
              aria-label="More options"
              onClick={() => setSheet({ kind: 'main_menu' })}
              className="w-[30px] h-[30px] rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
              style={{ color: 'var(--tm-muted)' }}
            >
              <VishIcon type="MORE_VERT" size={19} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scroll Area */}
      <main ref={scrollRef} className="flex-1 overflow-y-auto vish-scroll">
        <div className="max-w-[720px] md:max-w-[980px] xl:max-w-[1260px] mx-auto px-[12px] md:px-[20px] pt-[14px] pb-[104px] flex flex-col gap-[16px]">
          {modeTabs.length === 0 && modeGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-[72px] px-6 gap-2">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center mb-1"
                style={{ backgroundColor: 'var(--tm-surface)', color: 'var(--tm-muted)' }}
              >
                <VishIcon type={isInc ? 'INCOGNITO' : 'TAB'} size={24} />
              </div>
              <h3 className="text-[15.5px] font-semibold" style={{ color: 'var(--tm-fg)' }}>
                No {isInc ? 'Incognito' : 'open'} tabs
              </h3>
              <p className="text-[13px]" style={{ color: 'var(--tm-muted)' }}>
                Tap + below to open a new {isInc ? 'private ' : ''}tab.
              </p>
            </div>
          ) : (
            <>
              {/* Pinned Strip */}
              {pinnedTabs.length > 0 && (
                <section className="flex flex-col">
                  <span
                    className="text-[10.5px] font-bold tracking-[0.08em] uppercase px-[2px] pb-[6px]"
                    style={{ color: 'var(--tm-muted)' }}
                  >
                    Pinned
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-[8px]">
                    {pinnedTabs.map((t) => (
                      <PinnedChip
                        key={t.id}
                        tab={t}
                        selectMode={selectMode}
                        isSelected={selectedIds.has(t.id)}
                        isCurrent={t.id === activeTabId}
                        isSettled={settledTabId === t.id}
                        onStartTabPointer={handleStartTabPointer}
                        onCardClick={handleCardClick}
                        onUnpin={handleUnpinTab}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Tab Group Folders */}
              {modeGroups.map((g) => (
                <GroupFolder
                  key={g.id}
                  group={g}
                  gTabs={tabsByGroup.get(g.id) ?? []}
                  viewMode={viewMode}
                  showPreviews={settings.tabShowPreviews}
                  dragEnabled={settings.tabDragEnabled}
                  isDarkTheme={isDarkTheme}
                  selectMode={selectMode}
                  selectedIds={selectedIds}
                  activeTabId={activeTabId}
                  settledTabId={settledTabId}
                  isSettled={settledGroupId === g.id}
                  onStartGroupPointer={handleStartGroupPointer}
                  onStartTabPointer={handleStartTabPointer}
                  onCardClick={handleCardClick}
                  onOpenTabMenu={handleOpenTabMenu}
                  onToggleCollapse={handleToggleCollapse}
                  onOpenGroupMenu={handleOpenGroupMenu}
                />
              ))}

              {/* Ungrouped Open Tabs */}
              {ungroupedOpenTabs.length > 0 && (
                <section className="flex flex-col">
                  {(pinnedTabs.length > 0 || modeGroups.length > 0) && (
                    <span
                      className="text-[10.5px] font-bold tracking-[0.08em] uppercase px-[2px] pb-[6px]"
                      style={{ color: 'var(--tm-muted)' }}
                    >
                      Open Tabs
                    </span>
                  )}
                  <div
                    className={
                      viewMode === 'grid'
                        ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-[10px]'
                        : 'flex flex-col gap-[7px]'
                    }
                  >
                    {ungroupedOpenTabs.map((t) => (
                      <TabCard
                        key={t.id}
                        tab={t}
                        containerKey="ungrouped"
                        viewMode={viewMode}
                        showPreviews={settings.tabShowPreviews}
                        dragEnabled={settings.tabDragEnabled}
                        isDarkTheme={isDarkTheme}
                        selectMode={selectMode}
                        isSelected={selectedIds.has(t.id)}
                        isCurrent={t.id === activeTabId}
                        isSettled={settledTabId === t.id}
                        onStartTabPointer={handleStartTabPointer}
                        onCardClick={handleCardClick}
                        onOpenMenu={handleOpenTabMenu}
                      />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </main>

      {/* Bottom Floating Pill Dock (Normal Mode) */}
      {!selectMode ? (
        <nav
          aria-label="Tab actions"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-28px)] max-w-[420px] md:max-w-[540px] h-[56px] md:h-[64px] px-[10px] md:px-4 rounded-full border backdrop-blur-xl grid grid-cols-[1fr_auto_1fr] items-center z-30"
          style={{
            backgroundColor: 'var(--tm-dock)',
            borderColor: 'var(--tm-border-strong)',
            boxShadow: '0 14px 36px rgba(0,0,0,0.44)',
          }}
        >
          <button
            type="button"
            onClick={() => switchMode(isInc ? 'normal' : 'incognito')}
            className="justify-self-start inline-flex items-center gap-[6px] md:gap-2 h-[38px] md:h-[44px] px-[12px] md:px-4 rounded-full text-[13px] md:text-[14px] font-semibold cursor-pointer hover:opacity-90 active:scale-95 transition-transform"
            style={{ color: 'var(--tm-fg)' }}
          >
            <VishIcon type={isInc ? 'TAB' : 'INCOGNITO'} size={19} />
            <span>{isInc ? 'Normal' : 'Incognito'}</span>
          </button>

          <button
            type="button"
            aria-label={isInc ? 'New incognito tab' : 'New tab'}
            onClick={() => onNewTab(isInc)}
            className="justify-self-center w-[42px] h-[42px] md:w-[48px] md:h-[48px] rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
            style={{
              backgroundColor: 'var(--tm-fg)',
              color: isInc ? '#130b20' : 'var(--tm-bg)',
            }}
          >
            <VishIcon type="PLUS" size={24} weight={400} />
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="justify-self-end inline-flex items-center h-[38px] md:h-[44px] px-[12px] md:px-4 rounded-full text-[13px] md:text-[14px] font-semibold cursor-pointer hover:opacity-90 active:scale-95 transition-transform"
            style={{ color: 'var(--tm-fg)' }}
          >
            Close
          </button>
        </nav>
      ) : (
        /* Multi-Select Floating Action Bar */
        <div
          role="region"
          aria-label="Multi-select actions"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-20px)] max-w-[520px] md:max-w-[680px] min-h-[56px] md:min-h-[64px] px-2.5 md:px-4 py-1.5 md:py-2 rounded-full border backdrop-blur-xl flex items-center justify-between gap-2 z-30"
          style={{
            backgroundColor: 'var(--tm-dock)',
            borderColor: 'var(--tm-accent)',
            boxShadow: '0 12px 32px rgba(0,0,0,0.46)',
          }}
        >
          <div className="flex items-center gap-1.5 shrink-0 pl-1">
            <span className="text-[12px] font-bold tabular-nums whitespace-nowrap">
              {selectedIds.size} selected
            </span>
            <button
              type="button"
              onClick={() => {
                if (allSelected) setSelectedIds(new Set());
                else setSelectedIds(new Set(modeTabs.map((t) => t.id)));
              }}
              className="h-[30px] px-2.5 rounded-full border text-[11.5px] font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--tm-surface)',
                borderColor: 'var(--tm-border)',
                color: 'var(--tm-fg)',
              }}
            >
              {allSelected ? 'None' : 'All'}
            </button>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => {
                const ids = Array.from(selectedIds);
                onSetTabsPinned(ids, !allSelPinned);
                showToast(`${allSelPinned ? 'Unpinned' : 'Pinned'} ${ids.length}`);
                exitSelectMode();
              }}
              className="h-[32px] px-2.5 rounded-full border text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35 shrink-0 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--tm-surface)',
                borderColor: 'var(--tm-border)',
                color: 'var(--tm-fg)',
              }}
            >
              <VishIcon type={allSelPinned ? 'UNPIN' : 'PIN'} size={13} />
              <span>{allSelPinned ? 'Unpin' : 'Pin'}</span>
            </button>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => {
                const ids = Array.from(selectedIds);
                if (modeGroups.length === 0) openGroupEditor(null, ids);
                else setSheet({ kind: 'group_picker', tabIds: ids });
              }}
              className="h-[32px] px-2.5 rounded-full text-[11.5px] font-semibold cursor-pointer disabled:opacity-35 shrink-0 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--tm-accent)',
                color: 'var(--tm-accent-fg)',
              }}
            >
              Group
            </button>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => {
                const ids = Array.from(selectedIds);
                const undo = onArchiveTabsWithUndo(ids);
                showToast(`Archived ${ids.length}`, undo);
                exitSelectMode();
              }}
              className="h-[32px] px-2.5 rounded-full border text-[11.5px] font-semibold cursor-pointer disabled:opacity-35 shrink-0 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--tm-surface)',
                borderColor: 'var(--tm-border)',
                color: 'var(--tm-fg)',
              }}
            >
              Archive
            </button>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => {
                const ids = Array.from(selectedIds);
                const undo = onDeleteTabsBulkWithUndo(ids);
                showToast(`Deleted ${ids.length}`, isInc ? null : undo);
                exitSelectMode();
              }}
              className="h-[32px] px-2.5 rounded-full text-[11.5px] font-semibold cursor-pointer disabled:opacity-35 shrink-0 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--tm-danger-bg)',
                color: 'var(--tm-danger)',
              }}
            >
              Delete
            </button>
            <button
              type="button"
              onClick={exitSelectMode}
              className="h-[32px] px-2.5 rounded-full border text-[11.5px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--tm-surface)',
                borderColor: 'var(--tm-border)',
                color: 'var(--tm-fg)',
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Toast Pill with Undo */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[82px] left-1/2 -translate-x-1/2 px-4 py-2 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-3 z-40 shadow-xl whitespace-nowrap vish-fade-in"
          style={{
            backgroundColor: 'var(--tm-fg)',
            color: isInc ? '#130b20' : 'var(--tm-bg)',
          }}
        >
          <span>{toastMsg}</span>
          {toastUndoFn && (
            <button
              type="button"
              onClick={() => {
                const fn = toastUndoFn;
                setToastMsg(null);
                setToastUndoFn(null);
                fn();
              }}
              className="text-[12px] font-bold uppercase tracking-wide cursor-pointer"
              style={{ color: 'var(--tm-accent)' }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Bottom Sheets / Modals */}
      {sheet.kind !== 'none' && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-3 backdrop-blur-sm vish-fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
          onClick={() => setSheet({ kind: 'none' })}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[82vh] overflow-y-auto vish-scroll rounded-[24px] border p-4 pb-5 flex flex-col gap-2 vish-sheet-up"
            style={{
              backgroundColor: 'var(--tm-surface)',
              borderColor: 'var(--tm-border-strong)',
              color: 'var(--tm-fg)',
            }}
          >
            <div
              className="w-9 h-1 rounded-full mx-auto mb-1 shrink-0"
              style={{ backgroundColor: 'var(--tm-border-strong)' }}
            />

            {sheet.kind === 'main_menu' && (
              <>
                <div className="text-[15px] font-bold px-1 mb-0.5">Tab Options</div>
                <button
                  type="button"
                  onClick={() => {
                    setSheet({ kind: 'none' });
                    setSelectMode(true);
                    setSelectedIds(new Set());
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="SELECT_CHECK" size={19} color="var(--tm-muted)" />
                  <span>Select tabs</span>
                </button>
                <button
                  type="button"
                  onClick={() => openGroupEditor(null, [])}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="GROUP_ADD" size={19} color="var(--tm-muted)" />
                  <span>New tab group</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSheet({ kind: 'none' });
                    onOpenTabSettings();
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="SETTINGS" size={19} color="var(--tm-muted)" />
                  <span>Tab settings</span>
                </button>
                <div className="border-t my-1" style={{ borderColor: 'var(--tm-border)' }} />
                <button
                  type="button"
                  disabled={modeTabs.length === 0}
                  onClick={() => {
                    if (settings.tabConfirmCloseAll) setSheet({ kind: 'close_all' });
                    else {
                      const undo = onCloseAllInMode(isInc);
                      setSheet({ kind: 'none' });
                      showToast('All tabs closed', isInc ? null : undo);
                    }
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left disabled:opacity-40"
                  style={{ color: 'var(--tm-danger)' }}
                >
                  <VishIcon type="TRASH" size={19} />
                  <span>Close all {isInc ? 'Incognito ' : ''}tabs</span>
                </button>
              </>
            )}

            {sheet.kind === 'close_all' && (
              <>
                <div className="text-[15px] font-bold px-1">
                  Close all {isInc ? 'Incognito ' : ''}tabs?
                </div>
                <p className="text-[13px] px-1" style={{ color: 'var(--tm-muted)' }}>
                  This will close {modeTabs.length} tab{modeTabs.length === 1 ? '' : 's'}
                  {modeGroups.length > 0
                    ? ` and ${modeGroups.length} group${modeGroups.length === 1 ? '' : 's'}`
                    : ''}
                  .
                </p>
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: 'none' })}
                    className="flex-1 h-[40px] rounded-[13px] border text-[13px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--tm-bg)',
                      borderColor: 'var(--tm-border)',
                      color: 'var(--tm-fg)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const undo = onCloseAllInMode(isInc);
                      setSheet({ kind: 'none' });
                      showToast('All tabs closed', isInc ? null : undo);
                    }}
                    className="flex-1 h-[40px] rounded-[13px] text-[13px] font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--tm-danger)' }}
                  >
                    Close all
                  </button>
                </div>
              </>
            )}

            {sheet.kind === 'tab_menu' && activeMenuTab && (
              <>
                <div className="text-[15px] font-bold px-1 truncate">{activeMenuTab.title}</div>
                <div
                  className="text-[11.5px] px-1 truncate -mt-1.5 mb-1"
                  style={{ color: 'var(--tm-muted)' }}
                >
                  {getTabDomain(activeMenuTab)}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onTogglePinTab(activeMenuTab.id);
                    showToast(activeMenuTab.pinned ? 'Unpinned' : 'Pinned');
                    setSheet({ kind: 'none' });
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon
                    type={activeMenuTab.pinned ? 'UNPIN' : 'PIN'}
                    size={19}
                    color="var(--tm-muted)"
                  />
                  <span>{activeMenuTab.pinned ? 'Unpin tab' : 'Pin tab'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const undo = onArchiveTabsWithUndo([activeMenuTab.id]);
                    showToast(`Archived "${activeMenuTab.title}"`, undo);
                    setSheet({ kind: 'none' });
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="ARCHIVE" size={19} color="var(--tm-muted)" />
                  <span>Archive tab</span>
                </button>
                <button
                  type="button"
                  onClick={() => openGroupEditor(null, [activeMenuTab.id])}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="GROUP_ADD" size={19} color="var(--tm-muted)" />
                  <span>Move to new group</span>
                </button>
                {groups
                  .filter(
                    (g) => g.incognito === activeMenuTab.isIncognito && g.id !== activeMenuTab.groupId
                  )
                  .map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        onMoveTabsToGroup([activeMenuTab.id], g.id);
                        showToast(`Moved to "${g.name}"`);
                        setSheet({ kind: 'none' });
                      }}
                      className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                    >
                      <span
                        className="w-[10px] h-[10px] rounded-full shrink-0 ml-1"
                        style={{ backgroundColor: g.color }}
                      />
                      <span className="truncate">Move to "{g.name}"</span>
                    </button>
                  ))}
                {activeMenuTab.groupId && (
                  <button
                    type="button"
                    onClick={() => {
                      onMoveTabsToGroup([activeMenuTab.id], null);
                      showToast('Removed from group');
                      setSheet({ kind: 'none' });
                    }}
                    className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                  >
                    <VishIcon type="CLOSE" size={19} color="var(--tm-muted)" />
                    <span>Remove from group</span>
                  </button>
                )}
                <div className="border-t my-1" style={{ borderColor: 'var(--tm-border)' }} />
                <button
                  type="button"
                  onClick={() => {
                    const undo = onDeleteTabWithUndo(activeMenuTab.id);
                    showToast(
                      `Closed "${activeMenuTab.title}"`,
                      activeMenuTab.isIncognito ? null : undo
                    );
                    setSheet({ kind: 'none' });
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                  style={{ color: 'var(--tm-danger)' }}
                >
                  <VishIcon type="TRASH" size={19} />
                  <span>Close tab</span>
                </button>
              </>
            )}

            {sheet.kind === 'group_menu' && activeMenuGroup && (
              <>
                <div className="flex items-center gap-2 px-1 mb-0.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: activeMenuGroup.color }}
                  />
                  <span className="text-[15px] font-bold truncate">{activeMenuGroup.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openGroupEditor(activeMenuGroup, [])}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="EDIT" size={19} color="var(--tm-muted)" />
                  <span>Rename & change color</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const undo = onArchiveGroupWithUndo(activeMenuGroup.id);
                    showToast(`Archived folder "${activeMenuGroup.name}"`, undo);
                    setSheet({ kind: 'none' });
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="ARCHIVE" size={19} color="var(--tm-muted)" />
                  <span>Archive group</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUngroupAll(activeMenuGroup.id);
                    showToast('Ungrouped all tabs');
                    setSheet({ kind: 'none' });
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="CLOSE" size={19} color="var(--tm-muted)" />
                  <span>Ungroup all tabs</span>
                </button>
                <div className="border-t my-1" style={{ borderColor: 'var(--tm-border)' }} />
                <button
                  type="button"
                  onClick={() => {
                    const undo = onDeleteGroupWithUndo(activeMenuGroup.id);
                    showToast(`Closed folder "${activeMenuGroup.name}"`, undo);
                    setSheet({ kind: 'none' });
                  }}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                  style={{ color: 'var(--tm-danger)' }}
                >
                  <VishIcon type="TRASH" size={19} />
                  <span>Close group</span>
                </button>
              </>
            )}

            {sheet.kind === 'group_picker' && (
              <>
                <div className="text-[15px] font-bold px-1">
                  Group {sheet.tabIds.length} tab{sheet.tabIds.length === 1 ? '' : 's'}
                </div>
                <button
                  type="button"
                  onClick={() => openGroupEditor(null, sheet.tabIds)}
                  className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                >
                  <VishIcon type="GROUP_ADD" size={19} color="var(--tm-muted)" />
                  <span>Create new group</span>
                </button>
                <div className="border-t my-1" style={{ borderColor: 'var(--tm-border)' }} />
                {modeGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onMoveTabsToGroup(sheet.tabIds, g.id);
                      showToast(`Added to "${g.name}"`);
                      setSheet({ kind: 'none' });
                      exitSelectMode();
                    }}
                    className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left"
                  >
                    <span
                      className="w-[10px] h-[10px] rounded-full shrink-0 ml-1"
                      style={{ backgroundColor: g.color }}
                    />
                    <span className="truncate">Add to "{g.name}"</span>
                  </button>
                ))}
              </>
            )}

            {sheet.kind === 'group_editor' && (
              <>
                <div className="text-[15px] font-bold px-1">
                  {sheet.existing ? 'Edit Group' : 'New Tab Group'}
                </div>
                <input
                  type="text"
                  autoFocus
                  value={groupNameInput}
                  maxLength={28}
                  placeholder="Group name"
                  onChange={(e) => setGroupNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const trimmed = groupNameInput.trim() || 'Untitled Group';
                      if (sheet.existing) {
                        onUpdateGroup(sheet.existing.id, trimmed, groupColorInput);
                        showToast('Group updated');
                      } else {
                        onCreateGroup(trimmed, groupColorInput, isInc, sheet.tabIds);
                        if (selectMode) exitSelectMode();
                        showToast(`Created "${trimmed}"`);
                      }
                      setSheet({ kind: 'none' });
                    }
                  }}
                  className="w-full h-[42px] px-3.5 rounded-[13px] border text-[14px] outline-none"
                  style={{
                    backgroundColor: 'var(--tm-bg)',
                    borderColor: 'var(--tm-border-strong)',
                    color: 'var(--tm-fg)',
                  }}
                />
                <div className="flex items-center justify-between px-1 py-2">
                  {TAB_GROUP_COLORS.map((c) => {
                    const selected = c.hex === groupColorInput;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        aria-label={c.name}
                        onClick={() => setGroupColorInput(c.hex)}
                        className="w-8 h-8 rounded-full cursor-pointer transition-transform flex items-center justify-center"
                        style={{
                          backgroundColor: c.hex,
                          border: selected ? '2.5px solid var(--tm-fg)' : '2.5px solid transparent',
                          transform: selected ? 'scale(1.12)' : 'scale(1)',
                        }}
                      />
                    );
                  })}
                </div>
                <div className="flex gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: 'none' })}
                    className="flex-1 h-[40px] rounded-[13px] border text-[13px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--tm-bg)',
                      borderColor: 'var(--tm-border)',
                      color: 'var(--tm-fg)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = groupNameInput.trim() || 'Untitled Group';
                      if (sheet.existing) {
                        onUpdateGroup(sheet.existing.id, trimmed, groupColorInput);
                        showToast('Group updated');
                      } else {
                        onCreateGroup(trimmed, groupColorInput, isInc, sheet.tabIds);
                        if (selectMode) exitSelectMode();
                        showToast(`Created "${trimmed}"`);
                      }
                      setSheet({ kind: 'none' });
                    }}
                    className="flex-1 h-[40px] rounded-[13px] text-[13px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--tm-accent)',
                      color: 'var(--tm-accent-fg)',
                    }}
                  >
                    {sheet.existing ? 'Save' : 'Create'}
                  </button>
                </div>
              </>
            )}

            {sheet.kind === 'archive' && (
              <>
                <div className="text-[15px] font-bold px-1">Archive ({archiveTotal})</div>
                <span
                  className="text-[10.5px] font-semibold tracking-[0.08em] uppercase px-1 pt-1"
                  style={{ color: 'var(--tm-muted)' }}
                >
                  Folders ({archivedGroups.length})
                </span>
                {archivedGroups.length === 0 ? (
                  <p className="text-[12.5px] px-1 pb-1" style={{ color: 'var(--tm-muted)' }}>
                    No archived folders.
                  </p>
                ) : (
                  archivedGroups.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-[13px] border"
                      style={{
                        backgroundColor: 'var(--tm-surface-2)',
                        borderColor: 'var(--tm-border)',
                      }}
                    >
                      <span
                        className="w-[11px] h-[11px] rounded-full shrink-0"
                        style={{ backgroundColor: g.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-semibold truncate">{g.name}</div>
                        <div className="text-[11px]" style={{ color: 'var(--tm-muted)' }}>
                          {g.tabs.length} tab{g.tabs.length === 1 ? '' : 's'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreArchivedGroup(g.id);
                          showToast(`Restored "${g.name}"`);
                        }}
                        className="h-[30px] px-2.5 rounded-full border text-[11.5px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--tm-surface)',
                          borderColor: 'var(--tm-border)',
                          color: 'var(--tm-fg)',
                        }}
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        aria-label="Delete folder permanently"
                        onClick={() => onDeleteArchivedGroup(g.id)}
                        className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                        style={{ color: 'var(--tm-muted)' }}
                      >
                        <VishIcon type="TRASH" size={16} />
                      </button>
                    </div>
                  ))
                )}

                <div className="border-t my-1" style={{ borderColor: 'var(--tm-border)' }} />

                <span
                  className="text-[10.5px] font-semibold tracking-[0.08em] uppercase px-1"
                  style={{ color: 'var(--tm-muted)' }}
                >
                  Tabs ({archivedTabs.length})
                </span>
                {archivedTabs.length === 0 ? (
                  <p className="text-[12.5px] px-1 pb-1" style={{ color: 'var(--tm-muted)' }}>
                    No archived tabs.
                  </p>
                ) : (
                  archivedTabs.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-[13px] border"
                      style={{
                        backgroundColor: 'var(--tm-surface-2)',
                        borderColor: 'var(--tm-border)',
                      }}
                    >
                      <span
                        className="w-[22px] h-[22px] rounded-full border flex items-center justify-center text-[10.5px] font-bold shrink-0"
                        style={{
                          backgroundColor: 'var(--tm-favicon-bg)',
                          borderColor: 'var(--tm-border)',
                          color: 'var(--tm-favicon-fg)',
                        }}
                      >
                        {getTabLetter(t)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-semibold truncate">{t.title}</div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--tm-muted)' }}>
                          {getTabDomain(t)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreArchivedTab(t.id);
                          showToast('Restored tab');
                        }}
                        className="h-[30px] px-2.5 rounded-full border text-[11.5px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--tm-surface)',
                          borderColor: 'var(--tm-border)',
                          color: 'var(--tm-fg)',
                        }}
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        aria-label="Delete tab permanently"
                        onClick={() => onDeleteArchivedTab(t.id)}
                        className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                        style={{ color: 'var(--tm-muted)' }}
                      >
                        <VishIcon type="TRASH" size={16} />
                      </button>
                    </div>
                  ))
                )}

                <div className="flex gap-2 mt-2">
                  {archiveTotal > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllArchive();
                        showToast('Archive cleared');
                      }}
                      className="flex-1 h-[40px] rounded-[13px] text-[13px] font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--tm-danger)' }}
                    >
                      Clear All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: 'none' })}
                    className="flex-1 h-[40px] rounded-[13px] border text-[13px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--tm-bg)',
                      borderColor: 'var(--tm-border)',
                      color: 'var(--tm-fg)',
                    }}
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Re-exported helper to toggle ThemeMode seamlessly from Tab Manager
export function nextThemeMode(isDark: boolean): ThemeMode {
  return isDark ? ThemeMode.LIGHT : ThemeMode.DARK;
}
