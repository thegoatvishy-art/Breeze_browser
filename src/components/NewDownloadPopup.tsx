import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NewDownloadOptions, PendingDownloadRequest } from '../state/extraDataModels';
import { VishSettingsState } from '../state/settingsModels';
import { AnalogClockTimeDialog, formatTime12h } from './BrowserSheets';

type NdlFileCategory = 'video' | 'audio' | 'app' | 'archive' | 'image' | 'doc' | 'none';

const NDL_TYPE_META: Record<NdlFileCategory, { label: string; short: string; color: string; bg: string; mime: string }> = {
  video: { label: 'Video', short: 'VID', color: 'var(--breeze-info)', bg: 'var(--breeze-info-bg)', mime: 'video/mp4' },
  audio: { label: 'Audio', short: 'AUD', color: 'var(--breeze-audio)', bg: 'var(--breeze-audio-bg)', mime: 'audio/mpeg' },
  app: { label: 'APK', short: 'APK', color: 'var(--breeze-success)', bg: 'var(--breeze-success-bg)', mime: 'application/vnd.android.package-archive' },
  archive: { label: 'ZIP', short: 'ZIP', color: 'var(--breeze-archive)', bg: 'var(--breeze-archive-bg)', mime: 'application/zip' },
  image: { label: 'Image', short: 'IMG', color: 'var(--breeze-image)', bg: 'var(--breeze-image-bg)', mime: 'image/jpeg' },
  doc: { label: 'Doc', short: 'DOC', color: 'var(--breeze-danger)', bg: 'var(--breeze-danger-bg)', mime: 'application/pdf' },
  none: { label: 'File', short: '—', color: 'var(--breeze-accent)', bg: 'var(--breeze-accent-soft)', mime: 'application/octet-stream' },
};

const QUICK_STORAGE_PATHS = [
  '/storage/emulated/0/Download/Breeze',
  '/storage/emulated/0/Download/Videos',
  '/storage/emulated/0/Movies/Breeze',
  '/storage/emulated/0/SDCard/Downloads',
];

const EST_SIZE_MB: Record<Exclude<NdlFileCategory, 'none'>, number> = {
  video: 640,
  audio: 48,
  app: 76,
  archive: 1146,
  image: 12.4,
  doc: 18.5,
};

function detectCategoryFromExt(ext: string): NdlFileCategory {
  const e = (ext || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!e) return 'none';
  if (['MP4', 'MKV', 'WEBM', 'AVI', 'MOV', 'M4V', 'FLV'].includes(e)) return 'video';
  if (['MP3', 'FLAC', 'WAV', 'AAC', 'M4A', 'OGG', 'OPUS'].includes(e)) return 'audio';
  if (['APK', 'XAPK', 'APKS', 'EXE', 'DMG', 'MSI', 'IPA'].includes(e)) return 'app';
  if (['ZIP', 'RAR', '7Z', 'TAR', 'GZ', 'BZ2', 'XZ', 'ISO'].includes(e)) return 'archive';
  if (['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'SVG', 'BMP', 'HEIC', 'AVIF'].includes(e)) return 'image';
  return 'doc';
}

function fmtSizeMB(mb: number): string {
  if (!mb || mb <= 0) return '—';
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb < 10) return `${mb.toFixed(1)} MB`;
  return `${Math.round(mb)} MB`;
}

function isLikelyUrl(text: string): boolean {
  if (!text) return false;
  return (
    /^(https?|ftp):\/\//i.test(text) ||
    /^magnet:\?/i.test(text) ||
    /^[\w.-]+\.[a-z]{2,}\/.+/i.test(text)
  );
}

function isRealPrefilledUrl(raw: string): boolean {
  const t = (raw || '').trim();
  if (!t || t === 'https://' || t === 'http://') return false;
  return isLikelyUrl(t);
}

function parseDownloadUrl(rawUrl: string): { url: string; baseName: string; ext: string } {
  let normalized = rawUrl.trim();
  if (!/^(https?|ftp|magnet):/i.test(normalized) && /^[\w.-]+\.[a-z]{2,}\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }
  let rawFile = '';
  try {
    const parsed = new URL(normalized);
    const qName =
      parsed.searchParams.get('filename') ||
      parsed.searchParams.get('file') ||
      parsed.searchParams.get('name');
    const seg = parsed.pathname.split('/').filter(Boolean).pop();
    rawFile = decodeURIComponent(qName || seg || '');
  } catch {
    rawFile = normalized.split('/').pop()?.split('?')[0] || '';
  }
  rawFile = rawFile.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Breeze_Download.mp4';
  const dotIdx = rawFile.lastIndexOf('.');
  const baseName = dotIdx > 0 ? rawFile.slice(0, dotIdx) : rawFile;
  const ext =
    dotIdx > 0
      ? rawFile
          .slice(dotIdx + 1)
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 6)
      : 'MP4';
  return { url: normalized, baseName, ext: ext || 'MP4' };
}

function computeNextTimestampMs(hhmm: string): { ms: number; label: string } {
  const [rawH, rawM] = (hhmm || '02:00').split(':');
  const h = Math.max(0, Math.min(23, Number.parseInt(rawH || '2', 10) || 0));
  const m = Math.max(0, Math.min(59, Number.parseInt(rawM || '0', 10) || 0));
  const target = new Date();
  target.setHours(h, m, 0, 0);
  if (target.getTime() <= Date.now()) {
    target.setDate(target.getDate() + 1);
  }
  return { ms: target.getTime(), label: formatTime12h(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`) };
}

const CategoryIcon: React.FC<{ category: NdlFileCategory }> = ({ category }) => {
  const m = NDL_TYPE_META[category];
  return (
    <div
      className="w-[44px] h-[44px] rounded-full flex items-center justify-center shrink-0 transition-colors"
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
        {category === 'none' && (
          <>
            <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
          </>
        )}
      </svg>
    </div>
  );
};

export const NewDownloadPopup: React.FC<{
  pending: PendingDownloadRequest;
  settings: VishSettingsState;
  onStartNow: (url: string, fileName: string, mimeType: string, opts?: NewDownloadOptions) => void;
  onAddPaused: (url: string, fileName: string, mimeType: string, opts?: NewDownloadOptions) => void;
  onSchedule: (
    url: string,
    fileName: string,
    mimeType: string,
    whenMs: number,
    label: string,
    opts?: NewDownloadOptions
  ) => void;
  onOpenInBrowser?: (url: string) => void;
  onShowStatus?: (msg: string) => void;
  onDismiss: () => void;
}> = ({
  pending,
  settings,
  onStartNow,
  onAddPaused,
  onSchedule,
  onOpenInBrowser,
  onShowStatus,
  onDismiss,
}) => {
  const defaultParts = [1, 2, 4, 8, 16].includes(settings.splitParts) ? settings.splitParts : 8;
  const defaultRetry = [0, 1, 3, 5, 10].includes(settings.retryCount)
    ? settings.retryCount
    : settings.retryCount === 0
      ? 0
      : 3;
  const defaultSpeedOpt = useMemo(() => {
    if (!settings.downloadSpeedLimitEnabled || settings.speedLimitKbps <= 0) return 0;
    const mb = Math.round(settings.speedLimitKbps / 1024);
    if ([2, 5, 10, 20].includes(mb)) return mb;
    return mb <= 3 ? 2 : mb <= 7 ? 5 : mb <= 15 ? 10 : 20;
  }, [settings.downloadSpeedLimitEnabled, settings.speedLimitKbps]);

  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [ext, setExt] = useState('');
  const [storagePath, setStoragePath] = useState(
    pending.destinationSubdir || settings.defaultDownloadPath || '/storage/emulated/0/Download/Breeze'
  );
  const [parts, setParts] = useState<number>(defaultParts);
  const [retry, setRetry] = useState<number>(defaultRetry);
  const [speedLimitMB, setSpeedLimitMB] = useState<number>(defaultSpeedOpt);
  const [timerHHMM, setTimerHHMM] = useState(settings.defaultScheduleTime || '02:00');
  const [timerEdited, setTimerEdited] = useState(false);

  const [fetched, setFetched] = useState(false);
  const [lastFetchedUrl, setLastFetchedUrl] = useState('');
  const [estMB, setEstMB] = useState(0);
  const [shake, setShake] = useState(false);
  const [localToast, setLocalToast] = useState<string | null>(null);

  const [sheet, setSheet] = useState<'folder' | 'stream' | null>(null);
  const [clockMode, setClockMode] = useState<'edit' | 'schedule' | null>(null);
  const [inbuiltPlayerUrl, setInbuiltPlayerUrl] = useState<string | null>(null);
  const [playerError, setPlayerError] = useState(false);

  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = (msg: string) => {
    setLocalToast(msg);
    onShowStatus?.(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setLocalToast(null), 2200);
  };

  // Auto-populate when opened from a real page/Grabber link
  useEffect(() => {
    if (isRealPrefilledUrl(pending.url)) {
      const info = parseDownloadUrl(pending.url);
      const suggested = (pending.suggestedName || '').trim();
      const sDot = suggested.lastIndexOf('.');
      const finalBase = sDot > 0 ? suggested.slice(0, sDot) : suggested || info.baseName;
      const finalExt =
        sDot > 0
          ? suggested
              .slice(sDot + 1)
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
              .slice(0, 6)
          : info.ext;
      const cat = detectCategoryFromExt(finalExt);
      setUrl(info.url);
      setName(finalBase);
      setExt(finalExt);
      setEstMB(cat !== 'none' ? EST_SIZE_MB[cat] : 128);
      setLastFetchedUrl(info.url);
      setFetched(true);
    }
  }, [pending.url, pending.suggestedName]);

  const cleanExt = ext.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const category = detectCategoryFromExt(cleanExt);
  const typeMeta = NDL_TYPE_META[category];
  const resumable = category !== 'app';

  const triggerShake = (msg: string) => {
    setShake(false);
    window.requestAnimationFrame(() => setShake(true));
    window.setTimeout(() => setShake(false), 320);
    urlInputRef.current?.focus();
    notify(msg);
  };

  const handleUrlInput = (val: string) => {
    setUrl(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setLastFetchedUrl('');
      setEstMB(0);
      setFetched(false);
    } else if (fetched && trimmed !== lastFetchedUrl) {
      setFetched(false);
    }
  };

  const handlePasteOrCopy = async () => {
    if (fetched && url.trim()) {
      try {
        navigator.clipboard?.writeText(url.trim()).catch(() => {});
      } catch {
        // Ignore clipboard errors
      }
      notify('Download link copied');
      return;
    }
    let nextUrl = '';
    let blocked = false;
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const clip = (await navigator.clipboard.readText()).trim();
        if (isLikelyUrl(clip)) nextUrl = clip;
      } else {
        blocked = true;
      }
    } catch {
      blocked = true;
    }
    if (!nextUrl) {
      nextUrl = 'https://cdn.example.com/media/Breeze_4K_Trailer.mp4';
      notify(blocked ? 'Clipboard blocked — pasted sample link' : 'Clipboard empty — pasted sample link');
    } else {
      notify('Link pasted — tap Fetch to load details');
    }
    setUrl(nextUrl);
    setFetched(false);
  };

  const runFetch = async () => {
    let target = url.trim();
    let fromClipboard = false;
    let blocked = false;
    if (!target) {
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          const clip = (await navigator.clipboard.readText()).trim();
          if (isLikelyUrl(clip)) {
            target = clip;
            fromClipboard = true;
          }
        } else {
          blocked = true;
        }
      } catch {
        blocked = true;
      }
    }
    if (!target) {
      target = 'https://cdn.example.com/media/Breeze_4K_Trailer.mp4';
      notify(blocked ? 'Clipboard blocked — loaded sample link' : 'Clipboard empty — loaded sample link');
    } else {
      notify(fromClipboard ? 'Link extracted from clipboard' : 'File details fetched');
    }
    const info = parseDownloadUrl(target);
    const cat = detectCategoryFromExt(info.ext);
    setUrl(info.url);
    setName(info.baseName);
    setExt(info.ext);
    setEstMB(cat !== 'none' ? EST_SIZE_MB[cat] : 128);
    setLastFetchedUrl(info.url);
    setFetched(true);
  };

  const buildPayload = (overrideHHMM?: string) => {
    const finalExt = cleanExt || 'MP4';
    const cat = detectCategoryFromExt(finalExt);
    const rawName = name.trim() || 'New_Download';
    const base = rawName.replace(/\.[a-z0-9]{1,6}$/i, '') || rawName;
    const fileName = `${base}.${finalExt.toLowerCase()}`;
    const trimmedUrl = url.trim();
    const resolvedUrl = trimmedUrl
      ? /^(https?|ftp|magnet):/i.test(trimmedUrl)
        ? trimmedUrl
        : `https://${trimmedUrl}`
      : `https://cdn.example.com/${fileName}`;
    const mime = NDL_TYPE_META[cat]?.mime || pending.mimeType || 'application/octet-stream';
    const estBytes = (estMB > 0 ? estMB : cat !== 'none' ? EST_SIZE_MB[cat] : 128) * 1024 * 1024;
    const hhmm = overrideHHMM || timerHHMM;
    const opts: NewDownloadOptions = {
      basePath: storagePath.trim() || '/storage/emulated/0/Download/Breeze',
      customParts: parts,
      speedLimitMB,
      retryOverride: retry,
      estBytes,
      resumable: cat !== 'app',
      fileExt: finalExt,
      scheduleTime: hhmm,
    };
    return { resolvedUrl, fileName, mime, opts, hhmm };
  };

  const handlePrimary = () => {
    if (!fetched) {
      void runFetch();
      return;
    }
    if (!url.trim()) {
      triggerShake('Tap Fetch or paste a download link first');
      return;
    }
    const { resolvedUrl, fileName, mime, opts } = buildPayload();
    onStartNow(resolvedUrl, fileName, mime, opts);
  };

  const handleAdd = () => {
    if (!url.trim()) {
      triggerShake('Tap Fetch or paste a download link first');
      return;
    }
    const { resolvedUrl, fileName, mime, opts } = buildPayload();
    onAddPaused(resolvedUrl, fileName, mime, { ...opts, startPaused: true });
  };

  const handleScheduleClick = () => {
    if (!url.trim()) {
      triggerShake('Tap Fetch or paste a download link first');
      return;
    }
    if (timerEdited) {
      const { resolvedUrl, fileName, mime, opts, hhmm } = buildPayload();
      const { ms, label } = computeNextTimestampMs(hhmm);
      onSchedule(resolvedUrl, fileName, mime, ms, label, opts);
    } else {
      setClockMode('schedule');
    }
  };

  const handlePlayOnline = () => {
    if (!url.trim()) {
      triggerShake('Fetch or paste a link to stream');
      return;
    }
    setSheet('stream');
  };

  return (
    <>
      {/* Main Popup Modal */}
      {clockMode === null && !inbuiltPlayerUrl && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--breeze-scrim)' }}
          onClick={onDismiss}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[396px] max-h-[92dvh] overflow-y-auto no-scrollbar rounded-[30px] border px-[18px] pt-5 pb-[18px] vish-modal-in"
            style={{
              backgroundColor: 'var(--breeze-modal)',
              borderColor: 'var(--breeze-accent-modal-border)',
              boxShadow: 'var(--breeze-modal-shadow)',
              color: 'var(--breeze-text)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-3 pb-3.5 mb-3.5 border-b"
              style={{ borderColor: 'var(--breeze-divider)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <CategoryIcon category={category} />
                <div className="min-w-0">
                  <div className="text-[16px] font-bold leading-[1.2]">New Download</div>
                  <div className="text-[11.5px] mt-0.5 tabular-nums" style={{ color: 'var(--breeze-muted)' }}>
                    Est. size:{' '}
                    <span className="font-semibold" style={{ color: 'var(--breeze-text)' }}>
                      {estMB > 0 ? fmtSizeMB(estMB) : '—'}
                    </span>
                  </div>
                </div>
              </div>
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0"
                style={
                  !cleanExt
                    ? { backgroundColor: 'var(--breeze-accent-tint)', color: 'var(--breeze-accent)' }
                    : resumable
                      ? { backgroundColor: 'var(--breeze-success-bg)', color: 'var(--breeze-success)' }
                      : { backgroundColor: 'var(--breeze-danger-bg)', color: 'var(--breeze-danger)' }
                }
              >
                {!cleanExt ? 'No link' : resumable ? 'Resumable' : 'Not Resumable'}
              </span>
            </div>

            {/* Row 1: Pill Download Link Bar */}
            <div className="mb-3">
              <div
                className="text-[10.5px] font-bold uppercase tracking-[0.07em] mx-1 mb-1.5"
                style={{ color: 'var(--breeze-section-label)' }}
              >
                Download Link
              </div>
              <div
                className="flex items-center gap-2 rounded-full border pl-1.5 pr-3.5 py-1 transition-all"
                style={{
                  backgroundColor: 'var(--breeze-input)',
                  borderColor: shake ? 'var(--breeze-danger)' : 'var(--breeze-divider)',
                  transform: shake ? 'translateX(4px)' : 'translateX(0)',
                }}
              >
                <button
                  type="button"
                  onClick={() => void handlePasteOrCopy()}
                  aria-label={fetched ? 'Copy link' : 'Paste from clipboard'}
                  title={fetched ? 'Copy link' : 'Paste from clipboard'}
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-92 transition-all breeze-accent-btn"
                  style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                >
                  {fetched ? (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" />
                      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                    </svg>
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2" />
                      <rect x="8" y="2" width="8" height="4" rx="1" />
                    </svg>
                  )}
                </button>
                <input
                  ref={urlInputRef}
                  type="url"
                  value={url}
                  autoComplete="off"
                  placeholder="Paste link or tap Fetch..."
                  onChange={(e) => handleUrlInput(e.target.value)}
                  className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[13px] py-1.5"
                  style={{ color: 'var(--breeze-text)' }}
                />
              </div>
            </div>

            {/* Row 2: Soft Rounded File Name + Pill Editable Type */}
            <div className="grid grid-cols-[1fr_124px] gap-2.5 mb-3 items-end">
              <div>
                <div
                  className="text-[10.5px] font-bold uppercase tracking-[0.07em] mx-1 mb-1.5"
                  style={{ color: 'var(--breeze-section-label)' }}
                >
                  File Name
                </div>
                <div
                  className="flex items-center h-[44px] rounded-[14px] border px-3"
                  style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)' }}
                >
                  <input
                    type="text"
                    value={name}
                    autoComplete="off"
                    placeholder="Auto-filled on fetch"
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13.5px] font-medium"
                    style={{ color: 'var(--breeze-text)' }}
                  />
                </div>
              </div>
              <div>
                <div
                  className="text-[10.5px] font-bold uppercase tracking-[0.07em] mx-1 mb-1.5"
                  style={{ color: 'var(--breeze-section-label)' }}
                >
                  Type
                </div>
                <div
                  className="flex items-center justify-between gap-1 h-[44px] rounded-full border pl-3 pr-1.5"
                  style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)' }}
                >
                  <input
                    type="text"
                    value={ext}
                    autoComplete="off"
                    placeholder="EXT"
                    onChange={(e) => setExt(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[12.5px] font-bold uppercase"
                    style={{ color: 'var(--breeze-accent)' }}
                  />
                  <span
                    className="text-[10px] font-bold rounded-full px-1.5 py-[3px] shrink-0 tracking-[0.03em]"
                    style={{ backgroundColor: typeMeta.bg, color: typeMeta.color }}
                  >
                    {typeMeta.short}
                  </span>
                </div>
              </div>
            </div>

            {/* Row 3: Storage Path + Browse Button */}
            <div>
              <div
                className="text-[10.5px] font-bold uppercase tracking-[0.07em] mx-1 mb-1.5"
                style={{ color: 'var(--breeze-section-label)' }}
              >
                Storage Path
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="flex-1 min-w-0 flex items-center h-[44px] rounded-[14px] border px-3"
                  style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)' }}
                >
                  <input
                    type="text"
                    value={storagePath}
                    onChange={(e) => setStoragePath(e.target.value)}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[12.5px]"
                    style={{ color: 'var(--breeze-text)' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSheet('folder')}
                  aria-label="Browse storage"
                  title="Browse storage"
                  className="w-[44px] h-[44px] rounded-full border flex items-center justify-center shrink-0 cursor-pointer active:scale-92 transition-all breeze-accent-btn"
                  style={{ backgroundColor: 'var(--breeze-accent-soft)', borderColor: 'var(--breeze-divider)', color: 'var(--breeze-accent)' }}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Row 4: 2x2 Pill Controls Grid (Parts, Retry, Speed, Timer) */}
            <div className="grid grid-cols-2 gap-2 my-3.5">
              <div
                className="flex items-center justify-between gap-2 h-[40px] rounded-full border pl-3.5 pr-3"
                style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)' }}
              >
                <span className="text-[10.5px] font-bold uppercase tracking-[0.05em]" style={{ color: 'var(--breeze-muted)' }}>
                  Parts
                </span>
                <select
                  value={parts}
                  onChange={(e) => setParts(Number(e.target.value))}
                  className="bg-transparent border-0 outline-none text-[12px] font-bold text-right cursor-pointer"
                  style={{ color: 'var(--breeze-accent)' }}
                >
                  {[1, 2, 4, 8, 16].map((n) => (
                    <option key={n} value={n} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div
                className="flex items-center justify-between gap-2 h-[40px] rounded-full border pl-3.5 pr-3"
                style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)' }}
              >
                <span className="text-[10.5px] font-bold uppercase tracking-[0.05em]" style={{ color: 'var(--breeze-muted)' }}>
                  Retry
                </span>
                <select
                  value={retry}
                  title="0 = Infinite retries"
                  onChange={(e) => setRetry(Number(e.target.value))}
                  className="bg-transparent border-0 outline-none text-[12px] font-bold text-right cursor-pointer"
                  style={{ color: 'var(--breeze-accent)' }}
                >
                  <option value={0} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>0 (∞)</option>
                  <option value={1} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>1x</option>
                  <option value={3} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>3x</option>
                  <option value={5} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>5x</option>
                  <option value={10} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>10x</option>
                </select>
              </div>

              <div
                className="flex items-center justify-between gap-2 h-[40px] rounded-full border pl-3.5 pr-3"
                style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)' }}
              >
                <span className="text-[10.5px] font-bold uppercase tracking-[0.05em]" style={{ color: 'var(--breeze-muted)' }}>
                  Speed
                </span>
                <select
                  value={speedLimitMB}
                  onChange={(e) => setSpeedLimitMB(Number(e.target.value))}
                  className="bg-transparent border-0 outline-none text-[12px] font-bold text-right cursor-pointer"
                  style={{ color: 'var(--breeze-accent)' }}
                >
                  <option value={0} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>Max</option>
                  <option value={2} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>2 MB/s</option>
                  <option value={5} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>5 MB/s</option>
                  <option value={10} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>10 MB/s</option>
                  <option value={20} style={{ backgroundColor: 'var(--breeze-card)', color: 'var(--breeze-text)' }}>20 MB/s</option>
                </select>
              </div>

              <div
                className="flex items-center justify-between gap-1.5 h-[40px] rounded-full border pl-3.5 pr-[5px]"
                style={{ backgroundColor: 'var(--breeze-input)', borderColor: 'var(--breeze-divider)' }}
              >
                <span className="text-[10.5px] font-bold uppercase tracking-[0.05em]" style={{ color: 'var(--breeze-muted)' }}>
                  Timer
                </span>
                <button
                  type="button"
                  onClick={() => setClockMode('edit')}
                  className="rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer active:scale-95 transition-transform tabular-nums"
                  style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
                >
                  {formatTime12h(timerHHMM)}
                </button>
              </div>
            </div>

            {/* Row 5: Schedule & Play Online */}
            <div className="grid grid-cols-2 gap-2 pt-3.5 border-t" style={{ borderColor: 'var(--breeze-divider)' }}>
              <button
                type="button"
                onClick={handleScheduleClick}
                className="h-[42px] rounded-full text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <span>Schedule</span>
              </button>
              <button
                type="button"
                onClick={handlePlayOnline}
                className="h-[42px] rounded-full text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                style={{ backgroundColor: 'var(--breeze-info-bg)', color: 'var(--breeze-info)' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="6 4 20 12 6 20 6 4" />
                </svg>
                <span>Play Online</span>
              </button>
            </div>

            {/* Row 6: Cancel, Add, Fetch/Download */}
            <div className="grid grid-cols-[1fr_1fr_1.35fr] gap-2 mt-2">
              <button
                type="button"
                onClick={onDismiss}
                className="h-[42px] rounded-full text-[13px] font-semibold cursor-pointer active:scale-95 transition-transform"
                style={{ backgroundColor: 'var(--breeze-subtle-fill)', color: 'var(--breeze-text)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAdd}
                className="h-[42px] rounded-full text-[13px] font-semibold cursor-pointer active:scale-95 transition-transform"
                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
              >
                Add
              </button>
              <button
                type="button"
                onClick={handlePrimary}
                className="h-[42px] rounded-full text-[13px] font-bold cursor-pointer active:scale-95 transition-transform"
                style={{ backgroundColor: 'var(--breeze-accent)', color: 'var(--breeze-on-accent)' }}
              >
                {fetched ? 'Download' : 'Fetch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Storage Folder / Play Online Bottom Sheet */}
      {sheet && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center"
          style={{ backgroundColor: 'var(--breeze-scrim)' }}
          onClick={() => setSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] rounded-t-[24px] border-t px-2 pt-2.5 pb-6 max-h-[82dvh] overflow-y-auto"
            style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)', color: 'var(--breeze-text)' }}
          >
            <div className="w-9 h-1 rounded-full mx-auto mb-3" style={{ backgroundColor: 'var(--breeze-handle)' }} />
            <div className="text-[14px] font-bold px-3.5 pb-0.5 truncate">
              {sheet === 'folder' ? 'Select Storage Folder' : 'Play Online'}
            </div>
            <div
              className="text-[11.5px] px-3.5 pb-2.5 mb-1.5 border-b"
              style={{ color: 'var(--breeze-muted)', borderColor: 'var(--breeze-divider)' }}
            >
              {sheet === 'folder' ? 'Choose where to save this file' : name.trim() || 'Stream'}
            </div>

            {sheet === 'folder' ? (
              QUICK_STORAGE_PATHS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setStoragePath(p);
                    setSheet(null);
                    notify('Storage path updated');
                  }}
                  className="w-full text-left px-3.5 py-3 rounded-[12px] text-[13.5px] font-medium cursor-pointer breeze-row-hover break-all"
                  style={{ color: storagePath === p ? 'var(--breeze-accent)' : 'var(--breeze-text)' }}
                >
                  {p}
                </button>
              ))
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSheet(null);
                    setPlayerError(false);
                    setInbuiltPlayerUrl(url.trim());
                  }}
                  className="w-full text-left px-3.5 py-3 rounded-[12px] text-[14px] font-medium cursor-pointer breeze-row-hover"
                >
                  Play in Built-in Breeze Player
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const streamUrl = url.trim();
                    setSheet(null);
                    if (onOpenInBrowser) {
                      onOpenInBrowser(streamUrl);
                      notify('Opening stream in external tab…');
                    } else {
                      notify('Stream URL copied for external player');
                      navigator.clipboard?.writeText(streamUrl).catch(() => {});
                    }
                    onDismiss();
                  }}
                  className="w-full text-left px-3.5 py-3 rounded-[12px] text-[14px] font-medium cursor-pointer breeze-row-hover"
                >
                  Stream in Local Player (VLC / MX)
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Analog Clock Picker */}
      {clockMode !== null && (
        <AnalogClockTimeDialog
          value={timerHHMM}
          title={clockMode === 'schedule' ? 'Schedule Download Time' : 'Select Timer'}
          onConfirm={(hhmm) => {
            setTimerHHMM(hhmm);
            setTimerEdited(true);
            const wasSchedule = clockMode === 'schedule';
            setClockMode(null);
            if (wasSchedule) {
              const { resolvedUrl, fileName, mime, opts } = buildPayload(hhmm);
              const { ms, label } = computeNextTimestampMs(hhmm);
              onSchedule(resolvedUrl, fileName, mime, ms, label, opts);
            } else {
              notify(`Timer set to ${formatTime12h(hhmm)}`);
            }
          }}
          onDismiss={() => setClockMode(null)}
        />
      )}

      {/* Built-in Breeze Stream Player Modal */}
      {inbuiltPlayerUrl && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.82)' }}
          onClick={() => setInbuiltPlayerUrl(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-[24px] border overflow-hidden"
            style={{ backgroundColor: 'var(--breeze-card)', borderColor: 'var(--breeze-border)', color: 'var(--breeze-text)', boxShadow: 'var(--breeze-modal-shadow)' }}
          >
            <div className="px-4 py-3 flex items-center justify-between border-b" style={{ borderColor: 'var(--breeze-divider)' }}>
              <div className="min-w-0 pr-2">
                <div className="text-[14.5px] font-bold truncate">{name.trim() || 'Breeze Stream Player'}</div>
                <div className="text-[11px]" style={{ color: 'var(--breeze-muted)' }}>
                  Built-in Breeze Player • {cleanExt || 'STREAM'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInbuiltPlayerUrl(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="bg-black p-2">
              {playerError ? (
                <div className="py-10 px-4 text-center text-[13px] text-neutral-300">
                  Unable to play this stream inline. Try downloading or opening in an external player.
                </div>
              ) : category === 'audio' ? (
                <audio
                  src={inbuiltPlayerUrl}
                  controls
                  autoPlay
                  onError={() => setPlayerError(true)}
                  className="w-full my-4"
                />
              ) : (
                <video
                  src={inbuiltPlayerUrl}
                  controls
                  autoPlay
                  playsInline
                  onError={() => setPlayerError(true)}
                  className="w-full max-h-[260px] rounded-lg"
                />
              )}
            </div>
            <div className="px-4 py-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(inbuiltPlayerUrl).catch(() => {});
                  notify('Stream link copied');
                }}
                className="rounded-full px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent-soft)', color: 'var(--breeze-accent)' }}
              >
                Copy Link
              </button>
              <button
                type="button"
                onClick={() => {
                  setInbuiltPlayerUrl(null);
                  const { resolvedUrl, fileName, mime, opts } = buildPayload();
                  onStartNow(resolvedUrl, fileName, mime, opts);
                }}
                className="rounded-full px-4 py-1.5 text-[12px] font-bold cursor-pointer"
                style={{ backgroundColor: 'var(--breeze-accent)', color: 'var(--breeze-on-accent)' }}
              >
                Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle popup toast */}
      <div
        className="fixed bottom-[84px] left-1/2 rounded-full px-4 py-2.5 text-[12.5px] font-semibold border whitespace-nowrap z-[120] pointer-events-none"
        style={{
          backgroundColor: 'var(--breeze-toast-bg)',
          borderColor: 'var(--breeze-accent-border)',
          color: 'var(--breeze-toast-text)',
          boxShadow: 'var(--breeze-shadow)',
          opacity: localToast ? 1 : 0,
          transform: localToast ? 'translate(-50%, 0)' : 'translate(-50%, 20px)',
          transition: 'opacity 0.2s ease, transform 0.2s ease',
        }}
      >
        {localToast || ''}
      </div>
    </>
  );
};
