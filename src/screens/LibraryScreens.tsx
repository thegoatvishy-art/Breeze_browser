import React, { useState } from 'react';
import { ModalDialog } from '../components/BrowserSheets';
import { VishIcon } from '../components/VishIcon';
import {
  BookmarkEntry,
  DownloadEntry,
  HistoryEntry,
  SavedPageEntry,
} from '../state/extraDataModels';
import { formatBytes } from './SettingsHelpers';

const EmptyState: React.FC = () => (
  <div className="flex-1 flex items-center justify-center">
    <span className="text-[18px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
      ¯\_(ツ)_/¯
    </span>
  </div>
);

export const LibraryScreen: React.FC<{
  initialTab: number;
  bookmarks: BookmarkEntry[];
  history: HistoryEntry[];
  savedPages: SavedPageEntry[];
  onOpenUrl: (url: string, title?: string, savedPageId?: string) => void;
  onDeleteBookmark: (id: string) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onDeleteSavedPage: (id: string) => void;
  onBack: () => void;
}> = ({
  initialTab,
  bookmarks,
  history,
  savedPages,
  onOpenUrl,
  onDeleteBookmark,
  onDeleteHistory,
  onClearHistory,
  onDeleteSavedPage,
  onBack,
}) => {
  const [selectedTab, setSelectedTab] = useState(Math.max(0, Math.min(2, initialTab)));
  const [search, setSearch] = useState('');
  const [editMode, setEditMode] = useState(false);

  const q = search.trim().toLowerCase();
  const labels = ['Bookmarks', 'History', 'Saved pages'];

  const filteredBookmarks = bookmarks.filter(
    (b) => !q || b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)
  );
  const filteredHistory = history.filter(
    (h) => !q || h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)
  );
  const filteredSaved = savedPages.filter(
    (s) => !q || s.title.toLowerCase().includes(q) || s.url.toLowerCase().includes(q)
  );

  const tabs = [
    { label: 'Bookmarks', icon: 'BOOKMARKS' as const, count: bookmarks.length },
    { label: 'History', icon: 'HISTORY' as const, count: history.length },
    { label: 'Saved pages', icon: 'FILE' as const, count: savedPages.length },
  ];

  const activeItems =
    selectedTab === 0
      ? filteredBookmarks.map((b) => ({
          id: b.id,
          title: b.title,
          url: b.url,
          onOpen: () => onOpenUrl(b.url, b.title),
          onDelete: () => onDeleteBookmark(b.id),
        }))
      : selectedTab === 1
        ? filteredHistory.map((h) => ({
            id: h.id,
            title: h.title,
            url: h.url,
            onOpen: () => onOpenUrl(h.url, h.title),
            onDelete: () => onDeleteHistory(h.id),
          }))
        : filteredSaved.map((s) => ({
            id: s.id,
            title: s.title,
            url: s.url,
            onOpen: () => onOpenUrl(s.url, s.title, s.id),
            onDelete: () => onDeleteSavedPage(s.id),
          }));

  return (
    <div
      className="w-full h-full flex flex-col md:flex-row vish-page-enter"
      style={{ backgroundColor: 'var(--vish-bg)', color: 'var(--vish-on-bg)' }}
    >
      {/* Desktop / Tablet Sidebar */}
      <aside
        className="hidden md:flex w-[236px] lg:w-[264px] shrink-0 flex-col border-r p-3 gap-2"
        style={{ backgroundColor: 'var(--vish-surface)', borderColor: 'var(--breeze-divider)' }}
      >
        <div className="flex items-center gap-2 px-1 pb-2">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer vish-icon-btn"
            aria-label="Back"
          >
            <VishIcon type="ARROW_LEFT" size={20} />
          </button>
          <h1 className="text-[18px] font-semibold tracking-[-0.015em]">Library</h1>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {tabs.map((t, idx) => {
            const active = selectedTab === idx;
            return (
              <button
                key={t.label}
                type="button"
                onClick={() => {
                  setSelectedTab(idx);
                  setEditMode(false);
                }}
                className="w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left cursor-pointer transition-colors vish-row-interactive"
                style={{
                  backgroundColor: active ? 'var(--vish-primary-soft)' : 'transparent',
                  color: active ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
                }}
              >
                <VishIcon type={t.icon} size={19} />
                <span className="flex-1 text-[14px] font-medium truncate">{t.label}</span>
                <span
                  className="text-[11.5px] tabular-nums opacity-75"
                  style={{ color: active ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)' }}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </nav>

        <div
          className="pt-2 border-t flex items-center justify-between gap-2 px-1"
          style={{ borderColor: 'var(--breeze-divider)' }}
        >
          {selectedTab === 1 ? (
            <button
              type="button"
              onClick={onClearHistory}
              className="px-3 py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer breeze-hover"
              style={{ color: 'var(--vish-on-surface-variant)' }}
            >
              Clear history
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className="px-3 py-1.5 rounded-full text-[12.5px] font-semibold cursor-pointer breeze-hover"
            style={{ color: 'var(--vish-primary)' }}
          >
            {editMode ? 'Done' : 'Edit'}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden shrink-0" style={{ backgroundColor: 'var(--vish-surface)' }}>
        <div className="h-[50px] px-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer vish-icon-btn"
            aria-label="Back"
          >
            <VishIcon type="ARROW_LEFT" size={20} />
          </button>
          {labels.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setSelectedTab(idx);
                setEditMode(false);
              }}
              className="px-3 py-2 rounded-lg text-[15px] shrink-0 cursor-pointer vish-chip"
              style={{
                fontWeight: selectedTab === idx ? 600 : 400,
                color:
                  selectedTab === idx
                    ? 'var(--vish-on-surface)'
                    : 'var(--vish-on-surface-variant)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="px-4 pb-2.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="w-full h-10 px-3.5 rounded-lg border bg-transparent outline-none text-[14px]"
            style={{ borderColor: 'var(--vish-outline)' }}
          />
        </div>
      </div>

      {/* Main Content Pane */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Desktop Search Bar Header */}
        <div
          className="hidden md:flex items-center justify-between gap-4 px-6 h-[58px] border-b shrink-0"
          style={{ backgroundColor: 'var(--vish-bg)', borderColor: 'var(--breeze-divider)' }}
        >
          <h2 className="text-[18px] font-semibold tracking-[-0.015em] shrink-0">
            {labels[selectedTab]}
          </h2>
          <div
            className="w-full max-w-[380px] h-10 px-3.5 rounded-full border flex items-center gap-2"
            style={{
              backgroundColor: 'var(--vish-surface)',
              borderColor: 'var(--breeze-border)',
            }}
          >
            <VishIcon type="SEARCH" size={16} color="var(--vish-on-surface-variant)" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${labels[selectedTab].toLowerCase()}`}
              className="flex-1 bg-transparent outline-none text-[13.5px]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="p-0.5 cursor-pointer"
              >
                <VishIcon type="CLOSE" size={14} color="var(--vish-on-surface-variant)" />
              </button>
            )}
          </div>
        </div>

        <div
          key={selectedTab}
          className="flex-1 min-h-0 overflow-y-auto vish-scroll flex flex-col vish-fade-in md:px-6 md:py-4"
        >
          {activeItems.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="w-full md:max-w-[980px] md:mx-auto flex flex-col md:grid md:grid-cols-1 lg:grid-cols-2 md:gap-2.5">
              {activeItems.map((item) => (
                <div
                  key={item.id}
                  onClick={item.onOpen}
                  className="px-5 py-3 md:px-4 md:py-3 md:rounded-[16px] md:border flex items-center gap-3 cursor-pointer vish-row-interactive group transition-colors"
                  style={{
                    backgroundColor: 'var(--vish-surface)',
                    borderColor: 'var(--breeze-border)',
                  }}
                >
                  <span
                    className="hidden md:flex w-9 h-9 rounded-xl items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--vish-primary-soft)',
                      color: 'var(--vish-primary)',
                    }}
                  >
                    <VishIcon type={tabs[selectedTab].icon} size={17} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[14.5px] font-medium truncate">{item.title}</div>
                    <div
                      className="text-[12px] truncate"
                      style={{ color: 'var(--vish-on-surface-variant)' }}
                    >
                      {item.url}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      item.onDelete();
                    }}
                    className={`p-2 rounded-full cursor-pointer breeze-hover ${
                      editMode ? 'opacity-100' : 'hidden md:flex md:opacity-0 md:group-hover:opacity-100'
                    } transition-opacity`}
                    aria-label="Delete item"
                  >
                    <VishIcon type="CLOSE" size={15} color="var(--vish-on-surface-variant)" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Footer */}
      <div
        className="md:hidden h-[48px] px-5 flex items-center justify-between border-t shrink-0"
        style={{
          backgroundColor: 'var(--vish-surface)',
          borderColor: 'var(--breeze-divider)',
        }}
      >
        {selectedTab === 1 ? (
          <button
            type="button"
            onClick={onClearHistory}
            className="text-[14px] cursor-pointer"
            style={{ color: 'var(--vish-on-surface-variant)' }}
          >
            Clear
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => setEditMode((v) => !v)}
          className="text-[14px] cursor-pointer"
        >
          {editMode ? 'Done' : 'Edit'}
        </button>
      </div>
    </div>
  );
};

export const DownloadsScreen: React.FC<{
  downloads: DownloadEntry[];
  onOpenNewDialog: () => void;
  onPauseDownload: (entry: DownloadEntry) => void;
  onResumeDownload: (entry: DownloadEntry) => void;
  onCancelDownload: (entry: DownloadEntry) => void;
  onCopyLink: (url: string) => void;
  onDeleteDownloads: (ids: string[]) => void;
  onOpenSettings?: () => void;
  onBack: () => void;
}> = ({
  downloads,
  onOpenNewDialog,
  onPauseDownload,
  onResumeDownload,
  onCancelDownload,
  onCopyLink,
  onDeleteDownloads,
  onOpenSettings,
  onBack,
}) => {
  const categories = ['All', 'Documents', 'Archives', 'APK', 'Images', 'Video', 'Audio'];
  const [selectedCat, setSelectedCat] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [propertiesItem, setPropertiesItem] = useState<DownloadEntry | null>(null);
  const multiSelect = selectedIds.size > 0;

  const q = search.trim().toLowerCase();
  const filtered = downloads.filter((d) => {
    const matchesSearch = !q || d.fileName.toLowerCase().includes(q);
    const n = d.fileName.toLowerCase();
    const matchesCat =
      selectedCat === 'Documents'
        ? n.endsWith('.pdf') || n.endsWith('.doc') || n.endsWith('.txt')
        : selectedCat === 'Archives'
          ? n.endsWith('.zip') || n.endsWith('.tar') || n.endsWith('.7z')
          : selectedCat === 'APK'
            ? n.endsWith('.apk')
            : selectedCat === 'Images'
              ? d.mimeType.startsWith('image/')
              : selectedCat === 'Video'
                ? d.mimeType.startsWith('video/')
                : selectedCat === 'Audio'
                  ? d.mimeType.startsWith('audio/')
                  : true;
    return matchesSearch && matchesCat;
  });

  return (
    <div
      className="w-full h-full flex flex-col"
      style={{ backgroundColor: 'var(--vish-bg)', color: 'var(--vish-on-bg)' }}
    >
      <div className="shrink-0" style={{ backgroundColor: 'var(--vish-surface)' }}>
        <div className="h-[50px] px-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => (multiSelect ? setSelectedIds(new Set()) : onBack())}
            className="w-10 h-10 flex items-center justify-center cursor-pointer"
          >
            <VishIcon type={multiSelect ? 'CLOSE' : 'ARROW_LEFT'} size={20} />
          </button>
          <span className="text-[19px] font-medium flex-1">
            {multiSelect ? `${selectedIds.size} selected` : 'Downloads'}
          </span>
          {multiSelect ? (
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.size === downloads.length
                    ? new Set()
                    : new Set(downloads.map((d) => d.id))
                )
              }
              className="px-3 text-[13px] cursor-pointer"
              style={{ color: 'var(--vish-primary)' }}
            >
              {selectedIds.size === downloads.length ? 'Clear' : 'Select all'}
            </button>
          ) : (
            onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Download settings"
                title="Download settings"
                className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer vish-icon-btn"
              >
                <VishIcon type="SETTINGS" size={19} color="var(--vish-on-surface)" />
              </button>
            )
          )}
        </div>

        {downloads.length > 0 && !multiSelect && (
          <>
            <div className="px-4 pb-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="w-full h-10 px-3.5 rounded-lg border bg-transparent outline-none text-[14px]"
                style={{ borderColor: 'var(--vish-outline)' }}
              />
            </div>
            <div className="flex gap-2 px-4 pb-2.5 overflow-x-auto no-scrollbar">
              {categories.map((cat) => {
                const active = selectedCat === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCat(cat)}
                    className="px-3 py-1 rounded-[14px] text-[12px] shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--vish-surface-variant)' : 'transparent',
                      color: active ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto vish-scroll flex flex-col">
        {filtered.length === 0 ? (
          <EmptyState />
        ) : (
          filtered.map((d) => {
            const isSelected = selectedIds.has(d.id);
            const isDownloading =
              d.status === 'Downloading' || d.status === 'Queued' || d.status.startsWith('Retrying');
            const progress =
              d.totalBytes > 0 ? Math.min(100, Math.round((d.downloadedBytes / d.totalBytes) * 100)) : 0;

            return (
              <div
                key={d.id}
                className="relative px-4 py-3 flex items-center gap-3 border-b"
                style={{
                  borderColor: 'var(--breeze-divider)',
                  backgroundColor: isSelected ? 'var(--vish-primary-soft)' : 'transparent',
                }}
              >
                {multiSelect ? (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {
                      const next = new Set(selectedIds);
                      if (isSelected) next.delete(d.id);
                      else next.add(d.id);
                      setSelectedIds(next);
                    }}
                  />
                ) : (
                  <VishIcon type="DOWNLOADS" size={20} color="var(--vish-on-surface-variant)" />
                )}

                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-medium truncate">{d.fileName}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                    {d.status} · {formatBytes(d.downloadedBytes)} / {formatBytes(d.totalBytes)}
                    {d.speedBytesPerSec > 0 ? ` · ${formatBytes(d.speedBytesPerSec)}/s` : ''}
                  </div>
                  {(isDownloading || (d.status === 'Paused' && d.totalBytes > 0)) && (
                    <div
                      className="mt-1.5 h-[3px] w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--vish-surface-variant)' }}
                    >
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: 'var(--vish-primary)',
                        }}
                      />
                    </div>
                  )}
                </div>

                {!multiSelect && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(openMenuId === d.id ? null : d.id)}
                      className="w-9 h-9 flex items-center justify-center cursor-pointer"
                      aria-label="Download options"
                    >
                      <VishIcon type="MORE_VERT" size={18} color="var(--vish-on-surface-variant)" />
                    </button>
                    {openMenuId === d.id && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpenMenuId(null)} />
                        <div
                          className="absolute right-0 top-9 z-50 w-40 rounded-xl border py-1 shadow-xl text-[14px]"
                          style={{
                            backgroundColor: 'var(--vish-surface)',
                            borderColor: 'var(--vish-outline)',
                          }}
                        >
                          {isDownloading && (
                            <>
                              <button type="button" className="w-full px-3.5 py-2 text-left cursor-pointer" onClick={() => { setOpenMenuId(null); onPauseDownload(d); }}>Pause</button>
                              <button type="button" className="w-full px-3.5 py-2 text-left cursor-pointer" onClick={() => { setOpenMenuId(null); onCancelDownload(d); }}>Cancel</button>
                            </>
                          )}
                          {(d.status === 'Paused' ||
                            d.status.startsWith('Scheduled') ||
                            d.status === 'Cancelled' ||
                            d.status === 'Failed') && (
                            <button type="button" className="w-full px-3.5 py-2 text-left cursor-pointer" onClick={() => { setOpenMenuId(null); onResumeDownload(d); }}>
                              {d.status.startsWith('Scheduled')
                                ? 'Download now'
                                : d.status === 'Failed'
                                  ? 'Retry'
                                  : 'Resume'}
                            </button>
                          )}
                          <button type="button" className="w-full px-3.5 py-2 text-left cursor-pointer" onClick={() => { setOpenMenuId(null); onCopyLink(d.url); }}>Copy link</button>
                          <button type="button" className="w-full px-3.5 py-2 text-left cursor-pointer" onClick={() => { setOpenMenuId(null); setPropertiesItem(d); }}>Properties</button>
                          <button type="button" className="w-full px-3.5 py-2 text-left cursor-pointer" style={{ color: 'var(--vish-error)' }} onClick={() => { setOpenMenuId(null); onDeleteDownloads([d.id]); }}>Delete</button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div
        className="h-[50px] px-4 flex items-center justify-between border-t shrink-0"
        style={{
          backgroundColor: 'var(--vish-surface)',
          borderColor: 'var(--breeze-divider)',
        }}
      >
        {multiSelect ? (
          <>
            <span />
            <button
              type="button"
              onClick={() => {
                onDeleteDownloads(Array.from(selectedIds));
                setSelectedIds(new Set());
              }}
              className="text-[14px] cursor-pointer px-2 py-1"
              style={{ color: 'var(--vish-error)' }}
            >
              Delete
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onOpenNewDialog} className="text-[14px] cursor-pointer px-2 py-1">
              New
            </button>
            <button
              type="button"
              onClick={() => {
                if (downloads.length > 0) setSelectedIds(new Set([downloads[0].id]));
              }}
              className="text-[14px] cursor-pointer px-2 py-1"
            >
              Edit
            </button>
          </>
        )}
      </div>

      {propertiesItem && (
        <ModalDialog
          title="Properties"
          onDismiss={() => setPropertiesItem(null)}
          footer={
            <button
              type="button"
              onClick={() => setPropertiesItem(null)}
              className="px-3 py-1.5 cursor-pointer"
              style={{ color: 'var(--vish-primary)' }}
            >
              OK
            </button>
          }
        >
          <div className="flex flex-col gap-1.5 text-[13px]">
            <div>Name: {propertiesItem.fileName}</div>
            <div>Status: {propertiesItem.status}</div>
            <div>Size: {formatBytes(propertiesItem.downloadedBytes)} / {formatBytes(propertiesItem.totalBytes)}</div>
            <div>Type: {propertiesItem.mimeType}</div>
            <div style={{ color: 'var(--vish-on-surface-variant)' }}>Path: {propertiesItem.filePath}</div>
            <div style={{ color: 'var(--vish-on-surface-variant)' }}>Date: {new Date(propertiesItem.timestampMs).toLocaleString()}</div>
          </div>
        </ModalDialog>
      )}
    </div>
  );
};
