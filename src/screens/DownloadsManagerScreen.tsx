import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DownloadEntry } from '../state/extraDataModels';
import { VishSettingsState } from '../state/settingsModels';
import { AnalogClockTimeDialog, formatTime12h } from '../components/BrowserSheets';
import { VishIcon } from '../components/VishIcon';

type FileCategory = 'video' | 'audio' | 'app' | 'archive' | 'image' | 'doc';

const CATEGORY_TABS: Array<{ id: 'all' | FileCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Videos' },
  { id: 'audio', label: 'Audio' },
  { id: 'app', label: 'Apps' },
  { id: 'archive', label: 'Archives' },
  { id: 'image', label: 'Images' },
  { id: 'doc', label: 'Documents' },
];

const TYPE_META: Record<FileCategory, { label: string; short: string; color: string; bg: string }> = {
  video: { label: 'Video', short: 'VID', color: 'var(--breeze-info)', bg: 'var(--breeze-info-bg)' },
  audio: { label: 'Audio', short: 'AUD', color: 'var(--breeze-audio)', bg: 'var(--breeze-audio-bg)' },
  app: { label: 'APK', short: 'APK', color: 'var(--breeze-success)', bg: 'var(--breeze-success-bg)' },
  archive: { label: 'ZIP', short: 'ZIP', color: 'var(--breeze-archive)', bg: 'var(--breeze-archive-bg)' },
  image: { label: 'Image', short: 'IMG', color: 'var(--breeze-image)', bg: 'var(--breeze-image-bg)' },
  doc: { label: 'Doc', short: 'DOC', color: 'var(--breeze-danger)', bg: 'var(--breeze-danger-bg)' },
};

function getFileExt(name: string): string {
  const clean = name.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  if (idx <= 0 || idx === clean.length - 1) return 'FILE';
  return clean.slice(idx + 1).toUpperCase().slice(0, 5);
}

function getEntryExt(entry: DownloadEntry): string {
  if (entry.fileExt && entry.fileExt.trim()) {
    return entry.fileExt.trim().replace(/^\./, '').toUpperCase().slice(0, 5);
  }
  return getFileExt(entry.fileName);
}

function detectCategory(entry: DownloadEntry): FileCategory {
  const n = entry.fileName.toLowerCase();
  const m = (entry.mimeType || '').toLowerCase();
  if (m.startsWith('video/') || /\.(mp4|mkv|webm|mov|avi|flv|m4v)$/.test(n)) return 'video';
  if (m.startsWith('audio/') || /\.(mp3|flac|wav|ogg|m4a|aac|opus)$/.test(n)) return 'audio';
  if (m.includes('android.package-archive') || /\.(apk|xapk|apks|ipa|exe|dmg|msi)$/.test(n)) return 'app';
  if (m.includes('zip') || m.includes('tar') || m.includes('rar') || /\.(zip|rar|7z|tar|gz|bz2|xz|iso)$/.test(n)) return 'archive';
  if (m.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|svg|bmp|heic|avif)$/.test(n)) return 'image';
  return 'doc';
}

function fmtSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 10) return `${Math.round(mb)} MB`;
  if (mb >= 0.1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.max(1, Math.round(kb))} KB`;
}

function fmtEta(remainingBytes: number, speedBps: number): string {
  if (speedBps <= 0 || remainingBytes <= 0) return '—';
  const sec = Math.ceil(remainingBytes / speedBps);
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function fmtAddedDate(ts: number): string {
  const now = new Date();
  const d = new Date(ts);
  const sameDay = now.toDateString() === d.toDateString();
  if (sameDay) {
    return `Today, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (y.toDateString() === d.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function deriveScheduleHHMM(entry: DownloadEntry, fallbackHHMM: string): string {
  if (entry.scheduleTime && /^\d{2}:\d{2}$/.test(entry.scheduleTime)) return entry.scheduleTime;
  if (entry.scheduledAtMs > 0) {
    const dt = new Date(entry.scheduledAtMs);
    return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }
  return fallbackHHMM || '02:00';
}

function buildPartsProgress(entry: DownloadEntry, partsCount: number): number[] {
  const count = [1, 2, 4, 8, 16].includes(partsCount) ? partsCount : 8;
  if (entry.partsProgress && entry.partsProgress.length === count) {
    return entry.partsProgress;
  }
  const ratio = entry.totalBytes > 0 ? Math.max(0, Math.min(1, entry.downloadedBytes / entry.totalBytes)) : 0;
  const seed = entry.id.charCodeAt(entry.id.length - 1) || 1;
  return Array.from({ length: count }, (_, i) => {
    if (ratio <= 0) return 0;
    if (ratio >= 1) return 100;
    const wobble = Math.sin(i * 1.7 + seed) * 0.12;
    return Math.max(0, Math.min(100, (ratio + wobble) * 100));
  });
}

function isScheduledEntry(d: DownloadEntry): boolean {
  return d.status.startsWith('Scheduled') || (d.status === 'Queued' && d.scheduledAtMs > 0);
}

function isCompletedEntry(d: DownloadEntry): boolean {
  return d.status === 'Completed';
}

function isRunningEntry(d: DownloadEntry): boolean {
  return d.status === 'Downloading' || d.status === 'Queued' || d.status.startsWith('Retrying');
}

function isActiveTabEntry(d: DownloadEntry): boolean {
  return !isCompletedEntry(d) && !isScheduledEntry(d) && d.status !== 'Cancelled';
}

const FileTypeIcon: React.FC<{ category: FileCategory }> = ({ category }) => {
  const m = TYPE_META[category];
  return (
    <div
      className="w-[42px] h-[42px] rounded-[12px] flex items-center justify-center shrink-0"
      style={{ backgroundColor: m.bg, color: m.color }}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {category === 'video' && <polygon points="6 4 20 12 6 20 6 4" />}
        {category === 'audio' && (
          <>
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </>
        )}
        {category === 'app' && (
          <>
            <rect x="5" y="4" width="14" height="16" rx="3" />
            <path d="M10 16h4" />
          </>
        )}
        {category === 'archive' && <path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4" />}
        {category === 'image' && (
          <>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <path d="M21 15l-5-5L5 21" />
          </>
        )}
        {category === 'doc' && (
          <>
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
            <path d="M14 2v6h6M8 13h8M8 17h5" />
          </>
        )}
      </svg>
    </div>
  );
};

interface SheetAction {
  label: string;
  danger?: boolean;
  onClick: () => void;
}

export interface DownloadsManagerScreenProps {
  downloads: DownloadEntry[];
  settings: VishSettingsState;
  onUpdateSettings: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onOpenNewDialog: () => void;
  onPauseDownload: (entry: DownloadEntry) => void;
  onResumeDownload: (entry: DownloadEntry) => void;
  onPauseAll: () => void;
  onResumeAll: () => void;
  onUpdateUrl: (id: string, url: string) => void;
  onRename: (id: string, name: string) => void;
  onRedownload: (entry: DownloadEntry) => void;
  onReplaceFlag: (id: string) => void;
  onUpdateScheduleTime: (id: string, hhmm: string) => void;
  onOpenInBrowser: (url: string) => void;
  onCopyLink: (url: string) => void;
  onDeleteDownloads: (ids: string[], fromStorage?: boolean) => void;
  onOpenSettings: () => void;
  onBack: () => void;
  requestedTab?: { tab: 0 | 1 | 2; seq: number } | null;
}

export const DownloadsManagerScreen: React.FC<DownloadsManagerScreenProps> = ({
  downloads,
  settings,
  onUpdateSettings,
  onOpenNewDialog,
  onPauseDownload,
  onResumeDownload,
  onPauseAll,
  onResumeAll,
  onUpdateUrl,
  onRename,
  onRedownload,
  onReplaceFlag,
  onUpdateScheduleTime,
  onOpenInBrowser,
  onCopyLink,
  onDeleteDownloads,
  onOpenSettings,
  onBack,
  requestedTab,
}) => {
  const [tab, setTab] = useState<0 | 1 | 2>(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [libCategory, setLibCategory] = useState<'all' | FileCategory>('all');
  const [libView, setLibView] = useState<'list' | 'grid'>('list');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [spark, setSpark] = useState<number[]>([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const [sheet, setSheet] = useState<{ title: string; sub: string; items: SheetAction[] } | null>(null);
  const [propsModal, setPropsModal] = useState<{ title: string; rows: Array<[string, string]> } | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ id: string; value: string } | null>(null);
  const [linkTarget, setLinkTarget] = useState<{ id: string; value: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ title: string; desc: string; ids: string[]; clearSel?: boolean } | null>(null);
  const [deleteFromStorage, setDeleteFromStorage] = useState(true);
  const [clockTarget, setClockTarget] = useState<{ kind: 'default' } | { kind: 'item'; id: string; current: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const pressMovedRef = useRef(false);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const didLongPressRef = useRef(false);
  const swipeRef = useRef<{ active: boolean; startX: number; startY: number; lockH: boolean | null; dx: number }>({
    active: false,
    startX: 0,
    startY: 0,
    lockH: null,
    dx: 0,
  });

  const partsCount = [1, 2, 4, 8, 16].includes(settings.splitParts) ? settings.splitParts : 8;
  const resolveItemParts = useCallback(
    (entry: DownloadEntry) =>
      entry.customParts && [1, 2, 4, 8, 16].includes(entry.customParts) ? entry.customParts : partsCount,
    [partsCount]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const copyText = useCallback(
    (text: string, label: string) => {
      try {
        navigator.clipboard?.writeText(text).catch(() => {});
      } catch {
        // Fallback ignored
      }
      showToast(label);
    },
    [showToast]
  );

  const shareText = useCallback(
    (title: string, text: string) => {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        navigator.share({ title, url: text }).catch(() => {
          copyText(text, 'Link copied to share');
        });
      } else {
        copyText(text, 'Link copied to share');
      }
    },
    [copyText]
  );

  // Partition lists
  const activeItems = useMemo(() => downloads.filter(isActiveTabEntry), [downloads]);
  const scheduledItems = useMemo(() => downloads.filter(isScheduledEntry), [downloads]);
  const libraryItems = useMemo(() => downloads.filter(isCompletedEntry), [downloads]);

  const anyRunning = activeItems.some(isRunningEntry);
  const totalSpeedBps = activeItems.filter(isRunningEntry).reduce((s, d) => s + (d.speedBytesPerSec || 0), 0);
  const activeSize = activeItems.reduce((s, d) => s + Math.max(0, d.totalBytes), 0);
  const queuedSize = scheduledItems.reduce((s, d) => s + Math.max(0, d.totalBytes), 0);
  const remainingBytes = [...activeItems, ...scheduledItems].reduce(
    (s, d) => s + Math.max(0, (d.totalBytes > 0 ? d.totalBytes : 0) - d.downloadedBytes),
    0
  );

  const dashCats = useMemo(() => {
    const map = new Map<FileCategory, { count: number; bytes: number }>();
    for (const d of [...activeItems, ...scheduledItems]) {
      const cat = detectCategory(d);
      const prev = map.get(cat) || { count: 0, bytes: 0 };
      prev.count += 1;
      prev.bytes += Math.max(0, d.totalBytes || d.downloadedBytes);
      map.set(cat, prev);
    }
    return Array.from(map.entries()).map(([cat, stat]) => ({ cat, ...stat }));
  }, [activeItems, scheduledItems]);

  const libCatStats = useMemo(() => {
    const stats: Record<'all' | FileCategory, { count: number; bytes: number }> = {
      all: { count: 0, bytes: 0 },
      video: { count: 0, bytes: 0 },
      audio: { count: 0, bytes: 0 },
      app: { count: 0, bytes: 0 },
      archive: { count: 0, bytes: 0 },
      image: { count: 0, bytes: 0 },
      doc: { count: 0, bytes: 0 },
    };
    for (const f of libraryItems) {
      const cat = detectCategory(f);
      const sz = Math.max(0, f.totalBytes || f.downloadedBytes);
      stats.all.count += 1;
      stats.all.bytes += sz;
      stats[cat].count += 1;
      stats[cat].bytes += sz;
    }
    return stats;
  }, [libraryItems]);

  // Sparkline history update
  useEffect(() => {
    const mbps = totalSpeedBps / (1024 * 1024);
    setSpark((prev) => {
      const next = [...prev, mbps];
      return next.length > 14 ? next.slice(next.length - 14) : next;
    });
  }, [totalSpeedBps]);

  // Also gently animate sparkline tick while active so line scrolls live
  useEffect(() => {
    if (!anyRunning) return;
    const t = window.setInterval(() => {
      const mbps = totalSpeedBps / (1024 * 1024);
      setSpark((prev) => {
        const next = [...prev, mbps];
        return next.length > 14 ? next.slice(next.length - 14) : next;
      });
    }, 950);
    return () => window.clearInterval(t);
  }, [anyRunning, totalSpeedBps]);

  const sparkPoints = useMemo(() => {
    const maxS = Math.max(10, ...spark);
    return spark
      .map((v, i) => {
        const x = (i / Math.max(1, spark.length - 1)) * 116;
        const y = 34 - (v / maxS) * 28;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [spark]);

  const filteredLibrary = useMemo(() => {
    if (libCategory === 'all') return libraryItems;
    return libraryItems.filter((d) => detectCategory(d) === libCategory);
  }, [libraryItems, libCategory]);

  const libraryTotalBytes = useMemo(
    () => filteredLibrary.reduce((s, d) => s + Math.max(0, d.totalBytes || d.downloadedBytes), 0),
    [filteredLibrary]
  );

  const exitSelection = useCallback(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
  }, []);

  const switchTab = useCallback(
    (next: 0 | 1 | 2) => {
      setTab(next);
      setDragOffset(0);
      setIsDragging(false);
      if (next !== 2 && selectMode) exitSelection();
    },
    [selectMode, exitSelection]
  );

  useEffect(() => {
    if (!requestedTab) return;
    switchTab(requestedTab.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedTab?.seq]);

  const cancelLongPress = useCallback(() => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
  }, []);

  const startLongPress = useCallback(
    (id: string, clientX: number, clientY: number) => {
      cancelLongPress();
      pressMovedRef.current = false;
      didLongPressRef.current = false;
      pressStartRef.current = { x: clientX, y: clientY };
      pressTimerRef.current = window.setTimeout(() => {
        if (!pressMovedRef.current) {
          didLongPressRef.current = true;
          try {
            navigator.vibrate?.(25);
          } catch {
            // Vibrate unsupported
          }
          setSelectMode(true);
          setSelectedIds((prev) => new Set([...prev, id]));
        }
      }, 420);
    },
    [cancelLongPress]
  );

  const handleLibPointerMove = useCallback(
    (clientX: number, clientY: number) => {
      const start = pressStartRef.current;
      if (!start) return;
      if (Math.hypot(clientX - start.x, clientY - start.y) > 10) {
        pressMovedRef.current = true;
        cancelLongPress();
      }
    },
    [cancelLongPress]
  );

  const handleLibTap = (entry: DownloadEntry) => {
    if (didLongPressRef.current) {
      didLongPressRef.current = false;
      return;
    }
    if (selectMode) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(entry.id)) next.delete(entry.id);
        else next.add(entry.id);
        if (next.size === 0) setSelectMode(false);
        return next;
      });
      return;
    }
    const cat = detectCategory(entry);
    setPropsModal({
      title: entry.fileName,
      rows: [
        ['Category', TYPE_META[cat].label],
        ['Format', getEntryExt(entry)],
        ['Size', fmtSize(entry.totalBytes || entry.downloadedBytes)],
        ['Added', fmtAddedDate(entry.timestampMs)],
        ['Path', entry.filePath],
        ['URL', entry.url],
      ],
    });
  };

  // Horizontal swipe gesture (touch + mouse)
  const onSwipeStart = (clientX: number, clientY: number) => {
    swipeRef.current = { active: true, startX: clientX, startY: clientY, lockH: null, dx: 0 };
  };

  const onSwipeMove = useCallback(
    (clientX: number, clientY: number) => {
      const s = swipeRef.current;
      if (!s.active) return;
      const mx = clientX - s.startX;
      const my = clientY - s.startY;
      if (s.lockH === null && (Math.abs(mx) > 12 || Math.abs(my) > 12)) {
        s.lockH = Math.abs(mx) > Math.abs(my);
        if (s.lockH) {
          cancelLongPress();
          setIsDragging(true);
        }
      }
      if (s.lockH) {
        s.dx = mx;
        const paneW = viewportRef.current?.offsetWidth || 360;
        const clamped = Math.max(-paneW * 2, Math.min(0, -tab * paneW + mx));
        setDragOffset(clamped + tab * paneW);
      }
    },
    [cancelLongPress, tab]
  );

  const onSwipeEnd = useCallback(() => {
    const s = swipeRef.current;
    if (!s.active) return;
    s.active = false;
    setIsDragging(false);
    if (s.lockH) {
      if (s.dx < -55 && tab < 2) switchTab((tab + 1) as 0 | 1 | 2);
      else if (s.dx > 55 && tab > 0) switchTab((tab - 1) as 0 | 1 | 2);
      else setDragOffset(0);
    } else {
      setDragOffset(0);
    }
  }, [switchTab, tab]);

  useEffect(() => {
    const mm = (e: MouseEvent) => onSwipeMove(e.clientX, e.clientY);
    const mu = () => onSwipeEnd();
    window.addEventListener('mousemove', mm);
    window.addEventListener('mouseup', mu);
    return () => {
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', mu);
    };
  }, [onSwipeMove, onSwipeEnd]);

  const openDownloadSheet = (dl: DownloadEntry) => {
    const running = isRunningEntry(dl);
    const ext = getEntryExt(dl);
    const itemParts = resolveItemParts(dl);
    const effectiveSpeedMB =
      dl.speedLimitMB !== undefined
        ? dl.speedLimitMB
        : settings.downloadSpeedLimitEnabled
          ? Math.max(1, Math.round((settings.speedLimitKbps || 10240) / 1024))
          : 0;
    const effectiveRetry = dl.retryOverride !== undefined ? dl.retryOverride : settings.retryCount;
    setSheet({
      title: dl.fileName,
      sub: `${fmtSize(dl.downloadedBytes)} / ${fmtSize(dl.totalBytes)} • ${ext}`,
      items: [
        {
          label: running ? 'Pause Download' : dl.status === 'Failed' ? 'Retry Download' : 'Resume Download',
          onClick: () => {
            if (running) {
              onPauseDownload(dl);
              showToast('Paused download');
            } else {
              onResumeDownload(dl);
              showToast('Resumed download');
            }
          },
        },
        {
          label: 'Copy Link',
          onClick: () => {
            onCopyLink(dl.url);
            showToast('Download link copied');
          },
        },
        {
          label: 'Share',
          onClick: () => shareText(dl.fileName, dl.url),
        },
        {
          label: 'Replace',
          onClick: () => {
            onReplaceFlag(dl.id);
            showToast('Existing file will be replaced');
          },
        },
        {
          label: 'Update Download Link',
          onClick: () => setLinkTarget({ id: dl.id, value: dl.url }),
        },
        {
          label: 'Refresh in Browser',
          onClick: () => {
            const target = dl.sourceUrl || dl.url;
            onOpenInBrowser(target);
          },
        },
        {
          label: 'Redownload',
          onClick: () => {
            onRedownload(dl);
            showToast('Restarted download');
          },
        },
        {
          label: 'Properties',
          onClick: () =>
            setPropsModal({
              title: dl.fileName,
              rows: [
                ['Status', dl.status],
                ['URL', dl.url],
                ['Path', dl.filePath],
                ['Type', ext],
                ['Size', fmtSize(dl.totalBytes > 0 ? dl.totalBytes : dl.downloadedBytes)],
                ['Threads', `${itemParts} parallel part${itemParts === 1 ? '' : 's'}`],
                ['Speed Limit', effectiveSpeedMB > 0 ? `${effectiveSpeedMB} MB/s` : 'Unlimited'],
                ['Retries', effectiveRetry === 0 ? 'Infinite (∞)' : `${effectiveRetry}x`],
                ['Resume', dl.resumable !== false ? 'Supported' : 'Not supported'],
                ['Added', fmtAddedDate(dl.timestampMs)],
              ],
            }),
        },
        {
          label: 'Delete Download',
          danger: true,
          onClick: () => {
            setDeleteFromStorage(true);
            setDeleteTarget({
              title: 'Delete Download?',
              desc: `Remove "${dl.fileName}" from downloads?`,
              ids: [dl.id],
            });
          },
        },
      ],
    });
  };

  const openScheduledSheet = (dl: DownloadEntry) => {
    const schedHHMM = deriveScheduleHHMM(dl, settings.defaultScheduleTime);
    const itemParts = resolveItemParts(dl);
    const effectiveSpeedMB =
      dl.speedLimitMB !== undefined
        ? dl.speedLimitMB
        : settings.downloadSpeedLimitEnabled
          ? Math.max(1, Math.round((settings.speedLimitKbps || 10240) / 1024))
          : 0;
    const effectiveRetry = dl.retryOverride !== undefined ? dl.retryOverride : settings.retryCount;
    setSheet({
      title: dl.fileName,
      sub: `Scheduled: ${formatTime12h(schedHHMM)} • ${fmtSize(dl.totalBytes)}`,
      items: [
        {
          label: 'Start Now',
          onClick: () => {
            onResumeDownload(dl);
            switchTab(0);
            showToast(`Started ${dl.fileName}`);
          },
        },
        {
          label: 'Edit Schedule Time',
          onClick: () => setClockTarget({ kind: 'item', id: dl.id, current: schedHHMM }),
        },
        {
          label: 'Copy Link',
          onClick: () => {
            onCopyLink(dl.url);
            showToast('Download link copied');
          },
        },
        {
          label: 'Properties',
          onClick: () =>
            setPropsModal({
              title: dl.fileName,
              rows: [
                ['URL', dl.url],
                ['Path', dl.filePath],
                ['Scheduled', formatTime12h(schedHHMM)],
                ['Size', fmtSize(dl.totalBytes)],
                ['Threads', `${itemParts} parallel part${itemParts === 1 ? '' : 's'}`],
                ['Speed Limit', effectiveSpeedMB > 0 ? `${effectiveSpeedMB} MB/s` : 'Unlimited'],
                ['Retries', effectiveRetry === 0 ? 'Infinite (∞)' : `${effectiveRetry}x`],
              ],
            }),
        },
        {
          label: 'Remove from Schedule',
          danger: true,
          onClick: () => {
            setDeleteFromStorage(true);
            setDeleteTarget({
              title: 'Remove Scheduled Download?',
              desc: `Remove "${dl.fileName}" from your schedule?`,
              ids: [dl.id],
            });
          },
        },
      ],
    });
  };

  const speedDisplay = totalSpeedBps >= 1024 * 1024
    ? { val: (totalSpeedBps / (1024 * 1024)).toFixed(1), unit: 'MB/s' }
    : totalSpeedBps > 0
      ? { val: String(Math.round(totalSpeedBps / 1024)), unit: 'KB/s' }
      : { val: '0.0', unit: 'MB/s' };

  const selectedLibItems = libraryItems.filter((f) => selectedIds.has(f.id));
  const trackTransform = isDragging
    ? `translateX(calc(-${tab * 33.3333}% + ${dragOffset}px))`
    : `translateX(-${tab * 33.3333}%)`;

  return (
    <div
      className="w-full h-full flex justify-center overflow-hidden"
      style={{ backgroundColor: 'var(--breeze-bg)', color: 'var(--breeze-text)' }}
    >
      <div
        className="w-full max-w-[1160px] h-full flex flex-col relative overflow-hidden md:px-3"
        style={{ backgroundColor: 'var(--breeze-bg)' }}
      >
        {/* Top Selection Counter Bar (slides over header in Library multi-select) */}
        <div
          className="absolute top-0 left-0 right-0 h-[58px] px-3 flex items-center justify-between z-30 border-b"
          style={{
            backgroundColor: 'var(--breeze-card)',
            borderColor: 'var(--breeze-border)',
            transform: selectMode ? 'translateY(0)' : 'translateY(-100%)',
            transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exitSelection}
              aria-label="Cancel selection"
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-all breeze-hover"
            >
              <VishIcon type="CLOSE" size={21} />
            </button>
            <span className="text-[16px] font-bold tabular-nums">{selectedIds.size} selected</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedIds(new Set(filteredLibrary.map((f) => f.id)));
              setSelectMode(true);
            }}
            className="rounded-full px-3.5 py-2 text-[12.5px] font-semibold cursor-pointer active:scale-95 transition-transform"
            style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
          >
            Select All
          </button>
        </div>

        {/* Main Sticky Header */}
        <header
          className="shrink-0 z-20 border-b backdrop-blur-md"
          style={{ backgroundColor: 'var(--breeze-header-bg)', borderColor: 'var(--breeze-border)' }}
        >
          <div className="flex items-center justify-between px-3 pt-3 pb-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-92 transition-all breeze-hover"
              >
                <VishIcon type="ARROW_LEFT" size={22} />
              </button>
              <div
                className="w-[34px] h-[34px] rounded-[10px] flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
              >
                <VishIcon type="DOWNLOADS" size={20} />
              </div>
              <span className="text-[20px] font-bold tracking-[-0.02em] ml-0.5">Downloads</span>
            </div>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onOpenNewDialog}
                aria-label="New download"
                title="New download"
                className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-92 transition-all breeze-hover"
              >
                <VishIcon type="PLUS" size={22} />
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Download Settings"
                title="Download Settings"
                className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-92 transition-all breeze-hover"
              >
                <VishIcon type="SETTINGS" size={21} />
              </button>
            </div>
          </div>

          {/* 3-tab bar with sliding indicator */}
          <nav className="relative grid grid-cols-3" aria-label="Downloads navigation">
            {[
              { idx: 0 as const, label: 'Downloads', count: activeItems.length },
              { idx: 1 as const, label: 'Scheduled', count: scheduledItems.length },
              { idx: 2 as const, label: 'Library', count: libraryItems.length },
            ].map((t) => {
              const active = tab === t.idx;
              return (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => switchTab(t.idx)}
                  className="py-2.5 pb-3 px-1 flex items-center justify-center gap-1.5 text-[13.5px] font-semibold cursor-pointer transition-colors"
                  style={{ color: active ? 'var(--breeze-accent)' : 'var(--breeze-muted)' }}
                >
                  <span>{t.label}</span>
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums"
                    style={{
                      backgroundColor: active ? 'var(--breeze-accent-soft)' : 'var(--breeze-chip-bg)',
                      color: active ? 'var(--breeze-accent)' : 'var(--breeze-muted)',
                    }}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
            <div
              className="absolute bottom-0 left-0 w-1/3 h-[3px] flex justify-center pointer-events-none"
              style={{
                transform: `translateX(${tab * 100}%)`,
                transition: 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <div className="w-[60px] h-full rounded-full" style={{ backgroundColor: 'var(--breeze-accent)' }} />
            </div>
          </nav>
        </header>

        {/* Horizontal Swipe Viewport */}
        <main
          ref={viewportRef}
          className="flex-1 w-full overflow-hidden relative"
          onTouchStart={(e) => onSwipeStart(e.touches[0].clientX, e.touches[0].clientY)}
          onTouchMove={(e) => onSwipeMove(e.touches[0].clientX, e.touches[0].clientY)}
          onTouchEnd={onSwipeEnd}
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).closest('button, input, .no-swipe')) return;
            onSwipeStart(e.clientX, e.clientY);
          }}
        >
          <div
            className="flex h-full"
            style={{
              width: '300%',
              transform: trackTransform,
              transition: isDragging ? 'none' : 'transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
          >
            {/* ================= TAB 1: DOWNLOADS ================= */}
            <section className="w-1/3 h-full overflow-y-auto px-4 pt-4 pb-28 no-scrollbar">
              {/* Live progress notification strip if enabled */}
              {settings.downloadProgressNotif && anyRunning && (
                <div
                  className="mb-3.5 px-3.5 py-2.5 rounded-[14px] border flex items-center justify-between text-[12px]"
                  style={{ backgroundColor: 'var(--breeze-banner-bg)', borderColor: 'var(--breeze-banner-border)' }}
                >
                  <span className="font-medium truncate" style={{ color: 'var(--breeze-text)' }}>
                    {activeItems.filter(isRunningEntry).length} active • {speedDisplay.val} {speedDisplay.unit}
                  </span>
                  <span className="font-semibold tabular-nums shrink-0 ml-2" style={{ color: 'var(--breeze-accent)' }}>
                    ETA {fmtEta(remainingBytes, totalSpeedBps)}
                  </span>
                </div>
              )}

              {/* Network Status Dashboard */}
              <div className="mb-5">
                <div className="flex items-center justify-between px-1 pb-2">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--breeze-section-label)' }}>
                    Network Status
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--breeze-muted)' }}>
                    {partsCount} parallel part{partsCount === 1 ? '' : 's'}
                  </span>
                </div>

                <div
                  className="rounded-[20px] border p-4"
                  style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}
                >
                  <div className="flex items-center justify-between gap-3 mb-3.5">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--breeze-muted)' }}>
                        Live Speed
                      </div>
                      <div className="text-[26px] font-bold tracking-[-0.02em] leading-[1.15] tabular-nums">
                        {speedDisplay.val}
                        <span className="text-[13px] font-semibold ml-1" style={{ color: 'var(--breeze-accent)' }}>
                          {speedDisplay.unit}
                        </span>
                      </div>
                    </div>
                    <svg className="w-[116px] h-[38px] shrink-0" viewBox="0 0 116 38">
                      <polyline
                        fill="none"
                        stroke="var(--breeze-accent)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={sparkPoints}
                      />
                    </svg>
                  </div>

                  <div
                    className="grid grid-cols-3 gap-2 pt-3 border-t"
                    style={{ borderColor: 'var(--breeze-divider)' }}
                  >
                    {[
                      { label: 'Active', count: activeItems.length, size: fmtSize(activeSize) },
                      { label: 'Queued', count: scheduledItems.length, size: fmtSize(queuedSize) },
                      { label: 'Left', count: activeItems.length + scheduledItems.length, size: fmtSize(remainingBytes) },
                    ].map((st) => (
                      <div
                        key={st.label}
                        className="rounded-[12px] border px-2.5 py-2"
                        style={{ backgroundColor: 'var(--breeze-subtle-fill)', borderColor: 'var(--breeze-border)' }}
                      >
                        <div className="text-[10.5px] mb-0.5" style={{ color: 'var(--breeze-muted)' }}>
                          {st.label}
                        </div>
                        <div className="text-[13.5px] font-bold tabular-nums">{st.count}</div>
                        <div className="text-[10.5px] tabular-nums" style={{ color: 'var(--breeze-accent)' }}>
                          {st.size}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11.5px]" style={{ color: 'var(--breeze-muted)' }}>
                    <span>Total storage needed</span>
                    <strong className="tabular-nums" style={{ color: 'var(--breeze-text)' }}>
                      {fmtSize(activeSize + queuedSize)}
                    </strong>
                  </div>

                  <div className="mt-2.5 pt-2.5 border-t flex gap-1.5 overflow-x-auto no-scrollbar no-swipe" style={{ borderColor: 'var(--breeze-divider)' }}>
                    {dashCats.length === 0 ? (
                      <span className="text-[11px]" style={{ color: 'var(--breeze-muted)' }}>
                        No files queued
                      </span>
                    ) : (
                      dashCats.map(({ cat, count, bytes }) => {
                        const m = TYPE_META[cat];
                        return (
                          <span
                            key={cat}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-semibold whitespace-nowrap shrink-0 tabular-nums"
                            style={{
                              backgroundColor: 'var(--breeze-subtle-fill)',
                              borderColor: 'var(--breeze-border)',
                              color: 'var(--breeze-text)',
                            }}
                          >
                            <span
                              className="w-[7px] h-[7px] rounded-full shrink-0"
                              style={{ backgroundColor: m.color }}
                            />
                            <span>
                              {m.short} {count}
                            </span>
                            <span style={{ color: 'var(--breeze-muted)' }}>• {fmtSize(bytes)}</span>
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Active Downloads List */}
              <div className="mb-5">
                <div className="flex items-center justify-between px-1 pb-2">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--breeze-section-label)' }}>
                    Active Downloads
                  </span>
                  {activeItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (anyRunning) {
                          onPauseAll();
                          showToast('All downloads paused');
                        } else {
                          onResumeAll();
                          showToast('All downloads resumed');
                        }
                      }}
                      className="text-[12px] font-semibold px-1 py-0.5 cursor-pointer"
                      style={{ color: 'var(--breeze-accent)' }}
                    >
                      {anyRunning ? 'Pause all' : 'Resume all'}
                    </button>
                  )}
                </div>

                <div
                  className="rounded-[20px] border overflow-hidden"
                  style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}
                >
                  {activeItems.length === 0 ? (
                    <div className="py-10 px-4 text-center">
                      <p className="text-[13.5px] mb-3" style={{ color: 'var(--breeze-muted)' }}>
                        No active downloads
                      </p>
                      <button
                        type="button"
                        onClick={onOpenNewDialog}
                        className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer active:scale-95 transition-transform"
                        style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                      >
                        + New Download
                      </button>
                    </div>
                  ) : (
                    activeItems.map((dl, idx) => {
                      const cat = detectCategory(dl);
                      const m = TYPE_META[cat];
                      const ext = getEntryExt(dl);
                      const running = isRunningEntry(dl);
                      const leftBytes = Math.max(0, (dl.totalBytes > 0 ? dl.totalBytes : 0) - dl.downloadedBytes);
                      const pct =
                        dl.totalBytes > 0
                          ? Math.min(100, Math.round((dl.downloadedBytes / dl.totalBytes) * 100))
                          : 0;
                      const itemParts = resolveItemParts(dl);
                      const parts = buildPartsProgress(dl, itemParts);
                      const resumable = dl.resumable !== false;

                      return (
                        <div
                          key={dl.id}
                          className="p-3.5"
                          style={idx > 0 ? { borderTop: '1px solid var(--breeze-divider)' } : undefined}
                        >
                          <div className="flex items-start gap-3">
                            <FileTypeIcon category={cat} />
                            <div className="flex-1 min-w-0">
                              <div className="text-[14px] font-semibold truncate">{dl.fileName}</div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11.5px] tabular-nums" style={{ color: 'var(--breeze-muted)' }}>
                                <span
                                  className="text-[10px] font-bold px-1.5 py-[1px] rounded-[6px] tracking-[0.03em]"
                                  style={{ backgroundColor: m.bg, color: m.color }}
                                >
                                  {ext}
                                </span>
                                <span>
                                  {dl.status.startsWith('Retrying')
                                    ? dl.status
                                    : running
                                      ? dl.speedBytesPerSec > 0
                                        ? `${fmtSize(dl.speedBytesPerSec)}/s`
                                        : 'Connecting…'
                                      : dl.status}
                                </span>
                                <span>
                                  • {fmtSize(dl.downloadedBytes)} / {dl.totalBytes > 0 ? fmtSize(dl.totalBytes) : '—'}
                                </span>
                                {dl.totalBytes > 0 && <span>• {fmtSize(leftBytes)} left</span>}
                              </div>
                              <div className="mt-1.5">
                                <span
                                  className="inline-block text-[10px] font-semibold px-1.5 py-[1px] rounded-full"
                                  style={{
                                    backgroundColor: resumable ? 'var(--breeze-success-bg)' : 'var(--breeze-danger-bg)',
                                    color: resumable ? 'var(--breeze-success)' : 'var(--breeze-danger)',
                                  }}
                                >
                                  {resumable ? 'Resume supported' : 'No resume'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (running) {
                                    onPauseDownload(dl);
                                    showToast('Paused download');
                                  } else {
                                    onResumeDownload(dl);
                                    showToast('Resumed download');
                                  }
                                }}
                                aria-label={running ? 'Pause' : 'Resume'}
                                className="w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer breeze-hover active:scale-92 transition-all"
                              >
                                {running ? (
                                  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                                    <rect x="6" y="5" width="4" height="14" rx="1" />
                                    <rect x="14" y="5" width="4" height="14" rx="1" />
                                  </svg>
                                ) : (
                                  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                                    <polygon points="6 4 20 12 6 20 6 4" />
                                  </svg>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openDownloadSheet(dl)}
                                aria-label="More options"
                                className="w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer breeze-hover active:scale-92 transition-all"
                              >
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                                  <circle cx="12" cy="5" r="1.8" />
                                  <circle cx="12" cy="12" r="1.8" />
                                  <circle cx="12" cy="19" r="1.8" />
                                </svg>
                              </button>
                            </div>
                          </div>

                          {/* Segmented Multi-Part Progress Bar */}
                          <div className="mt-2.5">
                            <div className="flex gap-[3px] h-[6px] w-full">
                              {parts.map((p, i) => (
                                <div
                                  key={i}
                                  className="flex-1 h-full rounded-full overflow-hidden"
                                  style={{ backgroundColor: 'var(--breeze-track)' }}
                                >
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${Math.max(0, Math.min(100, p)).toFixed(1)}%`,
                                      backgroundColor: running ? 'var(--breeze-accent)' : 'var(--breeze-track-paused)',
                                      transition: 'width 0.35s linear',
                                    }}
                                  />
                                </div>
                              ))}
                            </div>
                            <div className="flex justify-between text-[10.5px] mt-1.5 tabular-nums" style={{ color: 'var(--breeze-muted)' }}>
                              <span>{itemParts} part{itemParts === 1 ? '' : 's'}</span>
                              <span>{pct}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>

            {/* ================= TAB 2: SCHEDULED ================= */}
            <section className="w-1/3 h-full overflow-y-auto px-4 pt-4 pb-28 no-scrollbar">
              {/* Default Schedule Banner */}
              <div className="mb-5">
                <div className="px-1 pb-2">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--breeze-section-label)' }}>
                    Default Schedule
                  </span>
                </div>
                <div
                  className="rounded-[20px] border px-4 py-3.5 flex items-center justify-between gap-3"
                  style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold">{formatTime12h(settings.defaultScheduleTime || '02:00')}</div>
                      <div className="text-[12px] truncate" style={{ color: 'var(--breeze-muted)' }}>
                        {settings.scheduleDownloadEnabled ? 'Auto-start enabled' : 'Auto-start paused'} •{' '}
                        {settings.downloadWifiOnly ? 'Wi-Fi only' : 'Any network'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setClockTarget({ kind: 'default' })}
                    className="rounded-full px-3.5 py-2 text-[12.5px] font-semibold shrink-0 cursor-pointer active:scale-95 transition-transform"
                    style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                  >
                    Edit Time
                  </button>
                </div>
              </div>

              {/* Scheduled & Queued List */}
              <div className="mb-5">
                <div className="flex items-center justify-between px-1 pb-2">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--breeze-section-label)' }}>
                    Scheduled &amp; Queued
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--breeze-muted)' }}>
                    {scheduledItems.length} file{scheduledItems.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div
                  className="rounded-[20px] border overflow-hidden"
                  style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}
                >
                  {scheduledItems.length === 0 ? (
                    <div className="py-10 px-4 text-center text-[13.5px]" style={{ color: 'var(--breeze-muted)' }}>
                      No scheduled downloads
                    </div>
                  ) : (
                    scheduledItems.map((dl, idx) => {
                      const cat = detectCategory(dl);
                      const m = TYPE_META[cat];
                      const ext = getEntryExt(dl);
                      const hhmm = deriveScheduleHHMM(dl, settings.defaultScheduleTime);
                      return (
                        <div
                          key={dl.id}
                          className="p-3.5 flex items-center gap-3"
                          style={idx > 0 ? { borderTop: '1px solid var(--breeze-divider)' } : undefined}
                        >
                          <FileTypeIcon category={cat} />
                          <div className="flex-1 min-w-0">
                            <div className="text-[14px] font-semibold truncate">{dl.fileName}</div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11.5px] tabular-nums" style={{ color: 'var(--breeze-muted)' }}>
                              <span
                                className="text-[10px] font-bold px-1.5 py-[1px] rounded-[6px]"
                                style={{ backgroundColor: m.bg, color: m.color }}
                              >
                                {ext}
                              </span>
                              <span>{dl.totalBytes > 0 ? fmtSize(dl.totalBytes) : 'Pending'}</span>
                              <button
                                type="button"
                                onClick={() => setClockTarget({ kind: 'item', id: dl.id, current: hhmm })}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full cursor-pointer"
                                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                              >
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                                  <circle cx="12" cy="12" r="9" />
                                  <path d="M12 7v5l3 2" />
                                </svg>
                                {formatTime12h(hhmm)}
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onResumeDownload(dl);
                                switchTab(0);
                                showToast(`Started ${dl.fileName}`);
                              }}
                              className="rounded-full px-3 py-1.5 text-[11.5px] font-semibold cursor-pointer active:scale-95 transition-transform"
                              style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                            >
                              Start
                            </button>
                            <button
                              type="button"
                              onClick={() => openScheduledSheet(dl)}
                              aria-label="More options"
                              className="w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer breeze-hover transition-colors"
                            >
                              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                                <circle cx="12" cy="5" r="1.8" />
                                <circle cx="12" cy="12" r="1.8" />
                                <circle cx="12" cy="19" r="1.8" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>

            {/* ================= TAB 3: LIBRARY ================= */}
            <section className="w-1/3 h-full overflow-y-auto px-4 pt-4 pb-28 no-scrollbar">
              {/* Category Filter Chips */}
              <div className="flex gap-2 pb-3 overflow-x-auto no-scrollbar no-swipe">
                {CATEGORY_TABS.map((c) => {
                  const active = libCategory === c.id;
                  const stat = libCatStats[c.id];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setLibCategory(c.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                      style={{
                        backgroundColor: active ? 'var(--breeze-accent)' : 'var(--breeze-card)',
                        borderColor: active ? 'var(--breeze-accent)' : 'var(--breeze-border)',
                        color: active ? 'var(--breeze-on-accent)' : 'var(--breeze-muted)',
                      }}
                    >
                      <span>{c.label}</span>
                      <span className="text-[11px] opacity-80 tabular-nums">
                        {stat.count} • {fmtSize(stat.bytes)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Summary & View Toggle */}
              <div className="flex items-center justify-between px-0.5 pb-2.5 text-[12px]" style={{ color: 'var(--breeze-muted)' }}>
                <span>
                  <strong style={{ color: 'var(--breeze-text)' }}>
                    {filteredLibrary.length} file{filteredLibrary.length === 1 ? '' : 's'}
                  </strong>{' '}
                  • {fmtSize(libraryTotalBytes)}
                </span>
                <div
                  className="inline-flex p-0.5 rounded-full border"
                  style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}
                >
                  <button
                    type="button"
                    onClick={() => setLibView('list')}
                    aria-label="List view"
                    className="w-8 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                    style={{
                      backgroundColor: libView === 'list' ? 'var(--breeze-accent-soft)' : 'transparent',
                      color: libView === 'list' ? 'var(--breeze-accent)' : 'var(--breeze-muted)',
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLibView('grid')}
                    aria-label="Grid view"
                    className="w-8 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                    style={{
                      backgroundColor: libView === 'grid' ? 'var(--breeze-accent-soft)' : 'transparent',
                      color: libView === 'grid' ? 'var(--breeze-accent)' : 'var(--breeze-muted)',
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                    </svg>
                  </button>
                </div>
              </div>

              {filteredLibrary.length === 0 ? (
                <div
                  className="rounded-[20px] border py-10 px-4 text-center text-[13.5px]"
                  style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)', color: 'var(--breeze-muted)' }}
                >
                  No files in this category
                </div>
              ) : libView === 'list' ? (
                <div
                  className="rounded-[20px] border overflow-hidden"
                  style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}
                >
                  {filteredLibrary.map((f, idx) => {
                    const cat = detectCategory(f);
                    const m = TYPE_META[cat];
                    const ext = getEntryExt(f);
                    const sel = selectedIds.has(f.id);
                    return (
                      <div
                        key={f.id}
                        onContextMenu={(e) => e.preventDefault()}
                        onPointerDown={(e) => startLongPress(f.id, e.clientX, e.clientY)}
                        onPointerMove={(e) => handleLibPointerMove(e.clientX, e.clientY)}
                        onPointerUp={cancelLongPress}
                        onPointerCancel={cancelLongPress}
                        onPointerLeave={cancelLongPress}
                        onClick={() => handleLibTap(f)}
                        className="flex items-center gap-3 px-3.5 py-3 select-none cursor-pointer transition-colors"
                        style={{
                          backgroundColor: sel ? 'var(--breeze-accent-tint)' : 'transparent',
                          borderTop: idx > 0 ? '1px solid var(--breeze-divider)' : undefined,
                        }}
                      >
                        {selectMode ? (
                          <div
                            className="w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all"
                            style={{
                              borderColor: sel ? 'var(--breeze-accent)' : 'var(--breeze-muted)',
                              backgroundColor: sel ? 'var(--breeze-accent)' : 'transparent',
                              color: 'var(--breeze-on-accent)',
                            }}
                          >
                            {sel && (
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20 6L9 17l-5-5" />
                              </svg>
                            )}
                          </div>
                        ) : (
                          <FileTypeIcon category={cat} />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-[14px] font-semibold truncate">{f.fileName}</div>
                          <div className="flex items-center gap-1.5 mt-1 text-[11.5px] tabular-nums" style={{ color: 'var(--breeze-muted)' }}>
                            <span
                              className="text-[10px] font-bold px-1.5 py-[1px] rounded-[6px]"
                              style={{ backgroundColor: m.bg, color: m.color }}
                            >
                              {ext}
                            </span>
                            <span>{fmtSize(f.totalBytes || f.downloadedBytes)}</span>
                            <span>• {fmtAddedDate(f.timestampMs)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
                  {filteredLibrary.map((f) => {
                    const cat = detectCategory(f);
                    const m = TYPE_META[cat];
                    const ext = getEntryExt(f);
                    const sel = selectedIds.has(f.id);
                    return (
                      <div
                        key={f.id}
                        onContextMenu={(e) => e.preventDefault()}
                        onPointerDown={(e) => startLongPress(f.id, e.clientX, e.clientY)}
                        onPointerMove={(e) => handleLibPointerMove(e.clientX, e.clientY)}
                        onPointerUp={cancelLongPress}
                        onPointerCancel={cancelLongPress}
                        onPointerLeave={cancelLongPress}
                        onClick={() => handleLibTap(f)}
                        className="rounded-[16px] border p-3 flex flex-col gap-2.5 select-none cursor-pointer transition-all"
                        style={{
                          backgroundColor: sel ? 'var(--breeze-accent-tint)' : 'var(--breeze-card)',
                          borderColor: sel ? 'var(--breeze-accent)' : 'var(--breeze-border)',
                        }}
                      >
                        <div className="flex items-start justify-between">
                          <FileTypeIcon category={cat} />
                          {selectMode ? (
                            <div
                              className="w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center shrink-0"
                              style={{
                                borderColor: sel ? 'var(--breeze-accent)' : 'var(--breeze-muted)',
                                backgroundColor: sel ? 'var(--breeze-accent)' : 'transparent',
                                color: 'var(--breeze-on-accent)',
                              }}
                            >
                              {sel && (
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M20 6L9 17l-5-5" />
                                </svg>
                              )}
                            </div>
                          ) : (
                            <span
                              className="text-[10px] font-bold px-1.5 py-[1px] rounded-[6px]"
                              style={{ backgroundColor: m.bg, color: m.color }}
                            >
                              {ext}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold truncate">{f.fileName}</div>
                          <div className="text-[11px] mt-0.5 tabular-nums truncate" style={{ color: 'var(--breeze-muted)' }}>
                            {fmtSize(f.totalBytes || f.downloadedBytes)} • {fmtAddedDate(f.timestampMs)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredLibrary.length > 0 && (
                <p className="text-center text-[11px] mt-4" style={{ color: 'var(--breeze-muted)' }}>
                  Long-press any file to select multiple items
                </p>
              )}
            </section>
          </div>
        </main>
      </div>

      {/* Floating Pill-Style Bottom Action Capsule (Library Multi-select) */}
      <div
        className="fixed bottom-4 left-1/2 w-[calc(100%-24px)] max-w-[490px] md:max-w-[640px] rounded-full px-2.5 md:px-4 py-1.5 md:py-2 flex items-center justify-between gap-0.5 md:gap-1.5 z-45 border backdrop-blur-lg overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--breeze-capsule-bg)',
          borderColor: 'var(--breeze-accent-border)',
          boxShadow: 'var(--breeze-shadow)',
          transform: selectMode && selectedIds.size > 0 ? 'translate(-50%, 0)' : 'translate(-50%, 140%)',
          opacity: selectMode && selectedIds.size > 0 ? 1 : 0,
          pointerEvents: selectMode && selectedIds.size > 0 ? 'auto' : 'none',
          transition: 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease',
        }}
      >
        {[
          {
            label: 'Delete',
            danger: true,
            icon: <path d="M3 6h18M8 6V4h8v2m-9 0l1 14h8l1-14" />,
            onClick: () => {
              setDeleteFromStorage(true);
              setDeleteTarget({
                title: `Delete ${selectedIds.size} file${selectedIds.size > 1 ? 's' : ''}?`,
                desc: 'Selected files will be removed from Library.',
                ids: Array.from(selectedIds),
                clearSel: true,
              });
            },
          },
          {
            label: 'Share',
            icon: (
              <>
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98" />
              </>
            ),
            onClick: () => {
              if (selectedLibItems.length === 1) shareText(selectedLibItems[0].fileName, selectedLibItems[0].url);
              else showToast(`Sharing ${selectedLibItems.length} files…`);
            },
          },
          {
            label: 'Rename',
            disabled: selectedIds.size !== 1,
            icon: (
              <>
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
              </>
            ),
            onClick: () => {
              if (selectedLibItems.length !== 1) return;
              setRenameTarget({ id: selectedLibItems[0].id, value: selectedLibItems[0].fileName });
            },
          },
          {
            label: 'Link',
            icon: (
              <>
                <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
              </>
            ),
            onClick: () => copyText(selectedLibItems.map((f) => f.url).join('\n'), 'Link copied'),
          },
          {
            label: 'Folder',
            icon: <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />,
            onClick: () => showToast(`Folder: ${settings.defaultDownloadPath}`),
          },
          {
            label: 'Path',
            icon: (
              <>
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
              </>
            ),
            onClick: () => copyText(selectedLibItems.map((f) => f.filePath).join('\n'), 'Path copied'),
          },
          {
            label: 'Info',
            icon: (
              <>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 16v-4M12 8h.01" />
              </>
            ),
            onClick: () => {
              if (selectedLibItems.length === 1) {
                const f = selectedLibItems[0];
                setPropsModal({
                  title: f.fileName,
                  rows: [
                    ['Size', fmtSize(f.totalBytes || f.downloadedBytes)],
                    ['Type', getEntryExt(f)],
                    ['Added', fmtAddedDate(f.timestampMs)],
                    ['Path', f.filePath],
                    ['URL', f.url],
                  ],
                });
              } else {
                const total = selectedLibItems.reduce((s, f) => s + (f.totalBytes || f.downloadedBytes), 0);
                setPropsModal({
                  title: `${selectedLibItems.length} Files Selected`,
                  rows: [
                    ['Total Size', fmtSize(total)],
                    ['Folder', settings.defaultDownloadPath],
                  ],
                });
              }
            },
          },
        ].map((act) => (
          <button
            key={act.label}
            type="button"
            disabled={act.disabled}
            onClick={act.onClick}
            className="flex flex-col items-center gap-[3px] px-2 py-1.5 rounded-full min-w-[48px] shrink-0 text-[9.5px] font-semibold cursor-pointer breeze-hover transition-all"
            style={{
              color: act.danger ? 'var(--breeze-danger)' : 'var(--breeze-text)',
              opacity: act.disabled ? 0.4 : 1,
              pointerEvents: act.disabled ? 'none' : 'auto',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {act.icon}
            </svg>
            <span>{act.label}</span>
          </button>
        ))}
      </div>

      {/* Bottom Sheet Menu */}
      {sheet && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center"
          style={{ backgroundColor: 'var(--breeze-scrim)' }}
          onClick={() => setSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] rounded-t-[24px] border-t px-2 pt-2.5 pb-6 max-h-[82dvh] overflow-y-auto"
            style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)' }}
          >
            <div className="w-9 h-1 rounded-full mx-auto mb-3" style={{ backgroundColor: 'var(--breeze-handle)' }} />
            <div className="text-[14px] font-bold px-3.5 pb-0.5 truncate">{sheet.title}</div>
            <div
              className="text-[11.5px] px-3.5 pb-2.5 mb-1.5 border-b"
              style={{ color: 'var(--breeze-muted)', borderColor: 'var(--breeze-divider)' }}
            >
              {sheet.sub}
            </div>
            {sheet.items.map((it) => (
              <button
                key={it.label}
                type="button"
                onClick={() => {
                  setSheet(null);
                  it.onClick();
                }}
                className="w-full text-left px-3.5 py-3 rounded-[12px] text-[14px] font-medium cursor-pointer breeze-row-hover transition-colors"
                style={{ color: it.danger ? 'var(--breeze-danger)' : 'var(--breeze-text)' }}
              >
                {it.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Properties Modal */}
      {propsModal && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--breeze-scrim)' }}
          onClick={() => setPropsModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-[26px] border p-5"
            style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)', boxShadow: 'var(--breeze-modal-shadow)' }}
          >
            <div className="text-[16px] font-bold mb-2.5 break-all">{propsModal.title}</div>
            <div>
              {propsModal.rows.map(([k, v], i) => (
                <div
                  key={k}
                  className="flex justify-between gap-3 py-2 text-[12.5px]"
                  style={i < propsModal.rows.length - 1 ? { borderBottom: '1px solid var(--breeze-divider)' } : undefined}
                >
                  <span className="shrink-0" style={{ color: 'var(--breeze-muted)' }}>
                    {k}
                  </span>
                  <span className="text-right break-all font-medium">{v}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end mt-4">
              <button
                type="button"
                onClick={() => setPropsModal(null)}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent)', color: 'var(--breeze-on-accent)' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--breeze-scrim)' }}
          onClick={() => setRenameTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-[26px] border p-5"
            style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)', boxShadow: 'var(--breeze-modal-shadow)' }}
          >
            <div className="text-[16px] font-bold mb-3">Rename File</div>
            <input
              value={renameTarget.value}
              onChange={(e) => setRenameTarget({ ...renameTarget, value: e.target.value })}
              className="w-full rounded-[12px] border px-3 py-2.5 text-[13.5px] outline-none"
              style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)', color: 'var(--breeze-text)' }}
            />
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onRename(renameTarget.id, renameTarget.value);
                  setRenameTarget(null);
                  showToast('File renamed');
                }}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent)', color: 'var(--breeze-on-accent)' }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Download Link Modal */}
      {linkTarget && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--breeze-scrim)' }}
          onClick={() => setLinkTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-[26px] border p-5"
            style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)', boxShadow: 'var(--breeze-modal-shadow)' }}
          >
            <div className="text-[16px] font-bold mb-3">Update Download Link</div>
            <input
              type="url"
              placeholder="https://..."
              value={linkTarget.value}
              onChange={(e) => setLinkTarget({ ...linkTarget, value: e.target.value })}
              className="w-full rounded-[12px] border px-3 py-2.5 text-[13.5px] outline-none"
              style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)', color: 'var(--breeze-text)' }}
            />
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setLinkTarget(null)}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateUrl(linkTarget.id, linkTarget.value);
                  setLinkTarget(null);
                  showToast('Download link updated');
                }}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent)', color: 'var(--breeze-on-accent)' }}
              >
                Update
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--breeze-scrim)' }}
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-[26px] border p-5"
            style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)', boxShadow: 'var(--breeze-modal-shadow)' }}
          >
            <div className="text-[16px] font-bold mb-2">{deleteTarget.title}</div>
            <p className="text-[13px] leading-[1.45]" style={{ color: 'var(--breeze-muted)' }}>
              {deleteTarget.desc}
            </p>
            <label
              className="mt-3.5 flex items-center gap-2.5 rounded-[12px] border px-3 py-2.5 cursor-pointer select-none"
              style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)' }}
            >
              <input
                type="checkbox"
                checked={deleteFromStorage}
                onChange={(e) => setDeleteFromStorage(e.target.checked)}
                className="w-4 h-4 cursor-pointer"
                style={{ accentColor: 'var(--breeze-accent)' }}
              />
              <span className="text-[12.5px] font-medium" style={{ color: 'var(--breeze-text)' }}>
                Also delete file from storage
              </span>
            </label>
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteDownloads(deleteTarget.ids, deleteFromStorage);
                  if (deleteTarget.clearSel) exitSelection();
                  setDeleteTarget(null);
                  showToast(deleteFromStorage ? 'Deleted from storage' : 'Removed from list');
                }}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-danger-bg)', color: 'var(--breeze-danger)' }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Round Analog Clock Time Picker (reused from BrowserSheets) */}
      {clockTarget && (
        <AnalogClockTimeDialog
          value={clockTarget.kind === 'default' ? settings.defaultScheduleTime || '02:00' : clockTarget.current}
          title={clockTarget.kind === 'default' ? 'Default Schedule Time' : 'Schedule Download Time'}
          onConfirm={(hhmm) => {
            if (clockTarget.kind === 'default') {
              onUpdateSettings((s) => ({ ...s, defaultScheduleTime: hhmm }));
              showToast(`Default time set to ${formatTime12h(hhmm)}`);
            } else {
              onUpdateScheduleTime(clockTarget.id, hhmm);
              showToast(`Scheduled for ${formatTime12h(hhmm)}`);
            }
            setClockTarget(null);
          }}
          onDismiss={() => setClockTarget(null)}
        />
      )}

      {/* Subtle Toast */}
      <div
        className="fixed bottom-[84px] left-1/2 rounded-full px-4 py-2.5 text-[12.5px] font-semibold border whitespace-nowrap z-[120] pointer-events-none"
        style={{
          backgroundColor: 'var(--breeze-toast-bg)',
          borderColor: 'var(--breeze-accent-border)',
          color: 'var(--breeze-toast-text)',
          boxShadow: 'var(--breeze-shadow)',
          opacity: toast ? 1 : 0,
          transform: toast ? 'translate(-50%, 0)' : 'translate(-50%, 20px)',
          transition: 'opacity 0.2s ease, transform 0.2s ease',
        }}
      >
        {toast || ''}
      </div>
    </div>
  );
};
