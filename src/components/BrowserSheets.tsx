import React, { useEffect, useMemo, useRef, useState } from 'react';
import { extractHost } from '../core/vishUrl';
import { localStore } from '../data/localStore';
import { APP_VERSION, AppReleaseInfo } from '../state/appUpdates';
import { BrowserTab, PendingDownloadRequest } from '../state/extraDataModels';
import { VishSwitch } from './BrowserChrome';
import { BreezeAppIcon } from './HomepageCanvas';
import { VishIcon, VishIconType } from './VishIcon';

export interface MenuGridAction {
  id: string;
  icon: VishIconType;
  label: string;
  active?: boolean;
  onClick: () => void;
  onLongPress?: () => void;
}

const MenuGridTile: React.FC<{ item: MenuGridAction }> = ({ item }) => {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const firedLongRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        firedLongRef.current = false;
        startPosRef.current = { x: e.clientX, y: e.clientY };
        if (item.onLongPress) {
          timerRef.current = window.setTimeout(() => {
            firedLongRef.current = true;
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
              try {
                navigator.vibrate(14);
              } catch {
                // Ignore
              }
            }
            item.onLongPress?.();
          }, 430);
        }
      }}
      onPointerMove={(e) => {
        if (!startPosRef.current) return;
        if (Math.hypot(e.clientX - startPosRef.current.x, e.clientY - startPosRef.current.y) > 10) {
          clearTimer();
        }
      }}
      onPointerUp={() => {
        clearTimer();
        startPosRef.current = null;
      }}
      onPointerCancel={() => {
        clearTimer();
        startPosRef.current = null;
      }}
      onContextMenu={(e) => {
        if (item.onLongPress) e.preventDefault();
      }}
      onClick={() => {
        if (firedLongRef.current) {
          firedLongRef.current = false;
          return;
        }
        item.onClick();
      }}
      className="flex flex-col items-center py-2.5 px-1 rounded-2xl cursor-pointer vish-icon-btn"
    >
      <span
        className="w-11 h-11 rounded-[14px] flex items-center justify-center transition-colors duration-150"
        style={{
          backgroundColor: item.active ? 'var(--vish-primary-soft)' : 'transparent',
        }}
      >
        <VishIcon
          type={item.icon}
          size={22}
          color={item.active ? 'var(--vish-primary)' : 'var(--vish-on-surface)'}
        />
      </span>
      <span
        className="mt-1 text-[11px] font-medium leading-[13px] text-center line-clamp-2 transition-colors duration-150"
        style={{
          color: item.active ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)',
        }}
      >
        {item.label}
      </span>
    </button>
  );
};

export const OverflowMenuSheet: React.FC<{
  pages: MenuGridAction[][];
  anchorTop?: boolean;
  onExit: () => void;
  onDismiss: () => void;
}> = ({ pages, anchorTop = false, onExit, onDismiss }) => {
  const [pageIdx, setPageIdx] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const trackWrapRef = useRef<HTMLDivElement | null>(null);
  const suppressTapRef = useRef(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const clampedIdx = Math.min(pageIdx, Math.max(0, pages.length - 1));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pages.length <= 1) return;
    suppressTapRef.current = false;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    if (!dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 0.85) {
      setDragging(true);
      suppressTapRef.current = true;
    }
    if (dragging || (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 0.85)) {
      const atStartEdge = clampedIdx === 0 && dx > 0;
      const atEndEdge = clampedIdx === pages.length - 1 && dx < 0;
      const damped = atStartEdge || atEndEdge ? dx * 0.28 : dx;
      setDragX(damped);
    }
  };

  const finishSwipe = (endX?: number) => {
    if (!swipeStartRef.current) return;
    const dx = endX !== undefined ? endX - swipeStartRef.current.x : dragX;
    const elapsed = Math.max(1, performance.now() - swipeStartRef.current.time);
    const velocity = dx / elapsed; // px/ms
    const width = trackWrapRef.current?.clientWidth || 360;
    const threshold = Math.max(38, width * 0.18);

    swipeStartRef.current = null;
    setDragging(false);
    setDragX(0);

    if ((dx <= -threshold || velocity <= -0.35) && clampedIdx < pages.length - 1) {
      setPageIdx(clampedIdx + 1);
    } else if ((dx >= threshold || velocity >= 0.35) && clampedIdx > 0) {
      setPageIdx(clampedIdx - 1);
    }
    if (suppressTapRef.current) {
      window.setTimeout(() => {
        suppressTapRef.current = false;
      }, 60);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex vish-fade-in ${
        anchorTop ? 'items-start justify-center sm:justify-end sm:pt-14 sm:pr-3' : 'items-end justify-center'
      }`}
      style={{ backgroundColor: 'var(--vish-scrim)' }}
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishSwipe(e.clientX)}
        onPointerCancel={() => finishSwipe()}
        className={`w-full overflow-hidden touch-pan-y border ${
          anchorTop
            ? 'sm:w-[468px] rounded-b-[26px] sm:rounded-[26px] vish-sheet-down'
            : 'max-w-[540px] mx-2 mb-2 rounded-[26px] vish-sheet-up'
        } px-1 py-3`}
        style={{
          backgroundColor: 'var(--breeze-modal)',
          borderColor: 'var(--breeze-border)',
          boxShadow: 'var(--breeze-modal-shadow)',
        }}
      >
        {anchorTop && (
          <div className="flex items-center justify-end gap-3 px-4 pb-1">
            <button
              type="button"
              onClick={onExit}
              aria-label="Reset session"
              className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
            >
              <VishIcon type="POWER" size={18} color="var(--vish-on-surface-variant)" />
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Collapse menu"
              className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
            >
              <VishIcon type="ARROW_UP" size={18} color="var(--vish-on-surface-variant)" />
            </button>
          </div>
        )}

        <div
          ref={trackWrapRef}
          className="w-full overflow-hidden"
          onClickCapture={(e) => {
            if (suppressTapRef.current) {
              e.stopPropagation();
              e.preventDefault();
            }
          }}
        >
          <div
            className="flex w-full"
            style={{
              transform: `translate3d(calc(-${clampedIdx * 100}% + ${dragX}px), 0, 0)`,
              transition: dragging ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
          >
            {pages.map((pageItems, pIdx) => {
              const pageRows: MenuGridAction[][] = [];
              for (let i = 0; i < pageItems.length; i += 5) {
                pageRows.push(pageItems.slice(i, i + 5));
              }
              return (
                <div key={pIdx} className="w-full shrink-0 flex flex-col">
                  {pageRows.map((row, rIdx) => (
                    <div key={rIdx} className="grid grid-cols-5">
                      {row.map((item) => (
                        <MenuGridTile key={item.id} item={item} />
                      ))}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {pages.length > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2 pb-1">
            {pages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Menu page ${idx + 1}`}
                onClick={() => setPageIdx(idx)}
                className="rounded-full cursor-pointer"
                style={{
                  width: idx === clampedIdx ? 16 : 6,
                  height: 6,
                  backgroundColor:
                    idx === clampedIdx
                      ? 'var(--vish-primary)'
                      : 'rgba(154,160,166,0.45)',
                  transition: 'width 200ms var(--vish-ease-out), background-color 180ms ease',
                }}
              />
            ))}
          </div>
        )}

        {!anchorTop && (
          <div className="flex items-center justify-end gap-3 px-4 pt-1">
            <button
              type="button"
              onClick={onExit}
              aria-label="Reset session"
              className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
            >
              <VishIcon type="POWER" size={18} color="var(--vish-on-surface-variant)" />
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close menu"
              className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
            >
              <VishIcon type="ARROW_DOWN" size={18} color="var(--vish-on-surface-variant)" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const TabSwitcherSheet: React.FC<{
  tabs: BrowserTab[];
  activeTabId: number;
  onSelectTab: (id: number) => void;
  onCloseTab: (id: number) => void;
  onNewTab: () => void;
  onNewIncognitoTab: () => void;
  onDismiss: () => void;
}> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onNewIncognitoTab,
  onDismiss,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-end justify-center vish-fade-in"
    style={{ backgroundColor: 'var(--vish-scrim)' }}
    onClick={onDismiss}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-[560px] rounded-t-[28px] pt-2.5 pb-2 border-t vish-sheet-up"
      style={{
        backgroundColor: 'var(--breeze-modal)',
        borderColor: 'var(--breeze-border)',
        boxShadow: 'var(--breeze-modal-shadow)',
      }}
    >
      <div
        className="w-[38px] h-[4px] rounded-full mx-auto mb-2.5"
        style={{ backgroundColor: 'var(--breeze-handle)' }}
      />
      <div className="max-h-[320px] overflow-y-auto vish-scroll">
        {tabs.map((tab) => {
          const isCurrent = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className="px-5 py-3.5 flex items-center gap-2.5 cursor-pointer vish-row-interactive"
              style={{
                backgroundColor: isCurrent ? 'var(--vish-primary-soft)' : undefined,
              }}
            >
              {tab.isIncognito && (
                <VishIcon
                  type="INCOGNITO"
                  size={16}
                  color={isCurrent ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)'}
                />
              )}
              <span
                className="flex-1 truncate text-[15px] transition-colors duration-150"
                style={{
                  color: isCurrent ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
                  fontWeight: isCurrent ? 500 : 400,
                }}
              >
                {tab.title}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
                aria-label="Close tab"
              >
                <VishIcon type="CLOSE" size={16} color="var(--vish-on-surface-variant)" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="border-t my-1.5" style={{ borderColor: 'var(--breeze-divider)' }} />
      <div className="flex items-center justify-evenly py-2">
        <button
          type="button"
          onClick={onNewIncognitoTab}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[14px] cursor-pointer vish-icon-btn"
        >
          <VishIcon type="INCOGNITO" size={16} />
          <span>Incognito</span>
        </button>
        <button
          type="button"
          onClick={onNewTab}
          className="w-11 h-11 rounded-full flex items-center justify-center text-[26px] leading-none cursor-pointer vish-icon-btn"
          aria-label="New tab"
        >
          +
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="px-3 py-2 rounded-xl text-[14px] cursor-pointer vish-icon-btn"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          Close
        </button>
      </div>
    </div>
  </div>
);

export const ModalDialog: React.FC<{
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  onDismiss: () => void;
}> = ({ title, children, footer, onDismiss }) => (
  <div
    className="fixed inset-0 z-[60] flex items-center justify-center p-4 vish-fade-in"
    style={{ backgroundColor: 'var(--breeze-scrim)' }}
    onClick={onDismiss}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-md rounded-[26px] border p-5 max-h-[85vh] flex flex-col vish-modal-in"
      style={{
        backgroundColor: 'var(--breeze-modal)',
        borderColor: 'var(--breeze-border)',
        boxShadow: 'var(--breeze-modal-shadow)',
      }}
    >
      <div className="text-[19px] font-semibold tracking-[-0.01em] mb-3.5">{title}</div>
      <div className="flex-1 overflow-y-auto vish-scroll text-[14px]">{children}</div>
      {footer && (
        <div
          className="flex items-center justify-end gap-2 mt-4 pt-3 border-t"
          style={{ borderColor: 'var(--breeze-divider)' }}
        >
          {footer}
        </div>
      )}
    </div>
  </div>
);

// --- Grabber Types & Helpers ---

export type GrabberMediaType = 'Image' | 'Video' | 'Audio' | 'File';
export type GrabberSortMode = 'quality' | 'size';

interface GrabberItem {
  url: string;
  fileName: string;
  type: GrabberMediaType;
  fileTypeLabel: string;
  mimeType: string;
  qualityLabel: string;
  qualityRank: number;
  sizeBytes: number | null;
  hasAudio: boolean;
}

const ARCHIVE_DOC_EXT_RE = /\.(pdf|docx?|txt|csv|xlsx?|pptx?|epub|zip|rar|7z|tar|gz|bz2|xz|apk|xapk|iso|dmg|exe|msi)(\?|$|#)/i;
const VIDEO_EXT_RE = /\.(mp4|webm|m3u8|mkv|mov|ogv|m4v)(\?|$|#)/i;
const AUDIO_EXT_RE = /\.(mp3|m4a|aac|ogg|wav|flac|opus)(\?|$|#)/i;
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg|ico|avif|bmp)(\?|$|#)/i;

function formatGrabberSize(bytes: number | null): string {
  if (bytes === null || bytes <= 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function detectFileTypeLabel(url: string, type: GrabberMediaType): string {
  const lower = url.toLowerCase();
  const extMatch = lower.match(/\.([a-z0-9]{2,5})(?:\?|#|$)/);
  if (extMatch) {
    const ext = extMatch[1].toUpperCase();
    if (ext === 'JPEG') return 'JPG';
    return ext;
  }
  if (type === 'Video') return 'VID';
  if (type === 'Audio') return 'AUD';
  if (type === 'Image') return 'IMG';
  return 'FILE';
}

function detectHasAudio(url: string, type: GrabberMediaType, explicitNoAudio = false): boolean {
  if (type === 'Audio') return true;
  if (type !== 'Video') return false;
  if (explicitNoAudio) return false;
  if (/(videoonly|video[-_]?only|no[-_]?audio|no[-_]?sound|silent|muted|audio=0|dash.*video|\.m4v(\?|$|#))/i.test(url)) {
    return false;
  }
  return true;
}

function detectMediaMeta(url: string, fallbackType?: GrabberMediaType, explicitNoAudio = false): {
  type: GrabberMediaType;
  fileTypeLabel: string;
  mimeType: string;
  fileName: string;
  qualityLabel: string;
  qualityRank: number;
  hasAudio: boolean;
} {
  let cleanPath = url;
  try {
    cleanPath = new URL(url).pathname;
  } catch {
    // Keep raw
  }
  const lower = url.toLowerCase();
  const rawName = cleanPath.split('/').filter(Boolean).pop() || 'resource';
  let fileName = rawName;
  try {
    fileName = decodeURIComponent(rawName);
  } catch {
    fileName = rawName;
  }

  let type: GrabberMediaType = fallbackType ?? 'File';
  let mimeType = 'application/octet-stream';
  if (VIDEO_EXT_RE.test(lower)) {
    type = 'Video';
    mimeType = lower.includes('.webm')
      ? 'video/webm'
      : lower.includes('.m3u8')
        ? 'application/x-mpegURL'
        : lower.includes('.mkv')
          ? 'video/x-matroska'
          : 'video/mp4';
  } else if (AUDIO_EXT_RE.test(lower)) {
    type = 'Audio';
    mimeType = lower.includes('.wav')
      ? 'audio/wav'
      : lower.includes('.ogg')
        ? 'audio/ogg'
        : lower.includes('.flac')
          ? 'audio/flac'
          : 'audio/mpeg';
  } else if (IMAGE_EXT_RE.test(lower)) {
    type = 'Image';
    mimeType = lower.includes('.svg')
      ? 'image/svg+xml'
      : lower.includes('.png')
        ? 'image/png'
        : lower.includes('.webp')
          ? 'image/webp'
          : lower.includes('.ico')
            ? 'image/x-icon'
            : 'image/jpeg';
  } else if (/\.pdf(\?|$|#)/i.test(lower)) {
    type = 'File';
    mimeType = 'application/pdf';
  } else if (/\.(apk|xapk)(\?|$|#)/i.test(lower)) {
    type = 'File';
    mimeType = 'application/vnd.android.package-archive';
  } else if (/\.(zip|rar|7z|tar|gz|bz2|xz)(\?|$|#)/i.test(lower)) {
    type = 'File';
    mimeType = 'application/zip';
  } else if (ARCHIVE_DOC_EXT_RE.test(lower)) {
    type = 'File';
    mimeType = 'application/octet-stream';
  } else if (/\.html?(\?|$|#)/i.test(lower) || type === 'File') {
    mimeType = 'text/html';
  }

  let qualityLabel = 'Standard';
  let qualityRank = 200;
  if (/(2160p|4k|uhd)/i.test(lower)) {
    qualityLabel = '2160p';
    qualityRank = 2160;
  } else if (/(1440p|2k|qhd)/i.test(lower)) {
    qualityLabel = '1440p';
    qualityRank = 1440;
  } else if (/(1080p|fhd)/i.test(lower)) {
    qualityLabel = '1080p';
    qualityRank = 1080;
  } else if (/720p/i.test(lower)) {
    qualityLabel = '720p';
    qualityRank = 720;
  } else if (/480p/i.test(lower)) {
    qualityLabel = '480p';
    qualityRank = 480;
  } else if (/360p/i.test(lower)) {
    qualityLabel = '360p';
    qualityRank = 360;
  } else if (/240p/i.test(lower)) {
    qualityLabel = '240p';
    qualityRank = 240;
  } else if (/flac|lossless/i.test(lower)) {
    qualityLabel = '960kbps';
    qualityRank = 960;
  } else if (/320k/i.test(lower)) {
    qualityLabel = '320kbps';
    qualityRank = 320;
  } else if (/256k/i.test(lower)) {
    qualityLabel = '256kbps';
    qualityRank = 256;
  } else if (/192k/i.test(lower)) {
    qualityLabel = '192kbps';
    qualityRank = 192;
  } else if (/128k/i.test(lower)) {
    qualityLabel = '128kbps';
    qualityRank = 128;
  } else if (type === 'Video') {
    qualityLabel = 'Stream';
    qualityRank = 500;
  } else if (type === 'Audio') {
    qualityLabel = 'Audio';
    qualityRank = 160;
  } else if (type === 'Image') {
    qualityLabel = lower.includes('.ico') ? 'Icon' : 'Image';
    qualityRank = lower.includes('.ico') ? 32 : 300;
  } else if (/\.(apk|xapk)(\?|$|#)/i.test(lower)) {
    qualityLabel = 'APK';
    qualityRank = 12;
  } else if (/\.(zip|rar|7z|tar|gz|bz2|xz)(\?|$|#)/i.test(lower)) {
    qualityLabel = 'Archive';
    qualityRank = 10;
  } else if (/\.pdf(\?|$|#)/i.test(lower)) {
    qualityLabel = 'PDF';
    qualityRank = 8;
  } else if (/\.(exe|dmg|msi|iso)(\?|$|#)/i.test(lower)) {
    qualityLabel = 'Package';
    qualityRank = 14;
  } else {
    qualityLabel = 'Doc';
    qualityRank = 5;
  }

  return {
    type,
    fileTypeLabel: detectFileTypeLabel(url, type),
    mimeType,
    fileName,
    qualityLabel,
    qualityRank,
    hasAudio: detectHasAudio(url, type, explicitNoAudio),
  };
}

function parseSavedHtmlResources(
  html: string,
  baseUrl: string,
  opts?: { disableImages?: boolean; disableDocuments?: boolean; disableAudio?: boolean }
): GrabberItem[] {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const seen = new Set<string>();
    const results: GrabberItem[] = [];

    const add = (rawSrc: string | null, fallbackType: GrabberMediaType, explicitNoAudio = false) => {
      if (!rawSrc) return;
      let resolved = rawSrc;
      try {
        resolved = new URL(rawSrc, baseUrl || undefined).toString();
      } catch {
        return;
      }
      if (!/^https?:\/\//i.test(resolved) || seen.has(resolved)) return;
      const meta = detectMediaMeta(resolved, fallbackType, explicitNoAudio);
      if (opts?.disableImages && meta.type === 'Image') return;
      if (opts?.disableDocuments && meta.type === 'File') return;
      if (opts?.disableAudio && meta.type === 'Audio') return;
      seen.add(resolved);
      results.push({ url: resolved, ...meta, sizeBytes: null });
    };

    doc.querySelectorAll('video, video source').forEach((el) => {
      const noAudio =
        el.getAttribute('data-has-audio') === 'false' ||
        el.getAttribute('data-no-audio') === 'true' ||
        el.getAttribute('data-muted') === 'true';
      add(el.getAttribute('src'), 'Video', noAudio);
    });
    if (!opts?.disableAudio) {
      doc.querySelectorAll('audio, audio source').forEach((el) => add(el.getAttribute('src'), 'Audio'));
    }
    if (!opts?.disableImages) {
      doc.querySelectorAll('img').forEach((el) => add(el.getAttribute('src'), 'Image'));
    }
    doc.querySelectorAll('a[href]').forEach((el) => {
      const href = el.getAttribute('href') || '';
      const isVideo = VIDEO_EXT_RE.test(href);
      const isAudio = AUDIO_EXT_RE.test(href);
      const isImage = IMAGE_EXT_RE.test(href);
      const isDoc = ARCHIVE_DOC_EXT_RE.test(href);
      if (
        isVideo ||
        (isAudio && !opts?.disableAudio) ||
        (isImage && !opts?.disableImages) ||
        (isDoc && !opts?.disableDocuments)
      ) {
        add(href, isImage ? 'Image' : isDoc ? 'File' : isAudio ? 'Audio' : 'Video');
      }
    });
    return results.slice(0, 60);
  } catch {
    return [];
  }
}

export function countGrabberMedia(
  pageUrl: string,
  savedPageHtml?: string,
  opts?: { disableAudio?: boolean }
): number {
  if (!/^https?:\/\//i.test(pageUrl)) return 0;
  const seen = new Set<string>();
  const direct = detectMediaMeta(pageUrl);
  if (direct.type === 'Video' || (direct.type === 'Audio' && !opts?.disableAudio)) {
    seen.add(pageUrl);
  }
  if (savedPageHtml) {
    for (const item of parseSavedHtmlResources(savedPageHtml, pageUrl, {
      disableImages: true,
      disableDocuments: true,
      disableAudio: opts?.disableAudio,
    })) {
      if (item.type === 'Video' || (item.type === 'Audio' && !opts?.disableAudio)) {
        seen.add(item.url);
      }
    }
  }
  return seen.size;
}

function safeCopyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopyText(text));
  }
  return Promise.resolve(fallbackCopyText(text));
}

function fallbackCopyText(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const InbuiltMediaPlayerModal: React.FC<{
  item: GrabberItem;
  onDownload: () => void;
  onCopy: () => void;
  onDismiss: () => void;
}> = ({ item, onDownload, onCopy, onDismiss }) => {
  const [mediaError, setMediaError] = useState(false);

  return (
    <ModalDialog
      title={
        <div className="min-w-0 pr-2">
          <div className="text-[16px] font-medium truncate">{item.fileName}</div>
          <div
            className="text-[11px] font-normal mt-0.5 truncate"
            style={{ color: 'var(--vish-on-surface-variant)' }}
          >
            Built-in player · {item.fileTypeLabel} · {item.qualityLabel} · {formatGrabberSize(item.sizeBytes)}
          </div>
        </div>
      }
      onDismiss={onDismiss}
      footer={
        <>
          <button
            type="button"
            onClick={onCopy}
            className="px-3 py-1.5 rounded-lg text-[13px] cursor-pointer vish-icon-btn"
          >
            Copy link
          </button>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg text-[13px] cursor-pointer vish-icon-btn inline-flex items-center gap-1"
          >
            <VishIcon type="EXTERNAL" size={14} />
            Local
          </a>
          <button
            type="button"
            onClick={onDownload}
            className="px-3.5 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--vish-primary)', color: 'var(--breeze-on-accent)' }}
          >
            Download
          </button>
        </>
      }
    >
      <div
        className="w-full rounded-2xl overflow-hidden flex items-center justify-center min-h-[160px]"
        style={{ backgroundColor: '#000000' }}
      >
        {mediaError ? (
          <div className="p-5 text-center text-[13px] text-neutral-300">
            <div className="mb-2 font-medium">Direct playback blocked or unsupported</div>
            <div className="text-[12px] opacity-75 mb-3">
              This resource cannot stream inside the embedded player due to format or CORS rules.
            </div>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium"
              style={{ backgroundColor: 'var(--vish-surface-variant)', color: 'var(--vish-primary)' }}
            >
              <VishIcon type="EXTERNAL" size={13} />
              Open in local player
            </a>
          </div>
        ) : item.type === 'Video' ? (
          <video
            src={item.url}
            controls
            autoPlay
            playsInline
            onError={() => setMediaError(true)}
            className="w-full max-h-[300px] bg-black"
          />
        ) : item.type === 'Audio' ? (
          <div className="w-full p-6 flex flex-col items-center gap-4">
            <VishIcon type="AUDIO" size={38} color="var(--vish-primary)" />
            <audio
              src={item.url}
              controls
              autoPlay
              onError={() => setMediaError(true)}
              className="w-full"
            />
          </div>
        ) : item.type === 'Image' ? (
          <img
            src={item.url}
            alt={item.fileName}
            onError={() => setMediaError(true)}
            className="max-w-full max-h-[300px] object-contain"
          />
        ) : (
          <div className="p-5 text-center text-[13px] text-neutral-300">
            <VishIcon type="FILE" size={32} color="var(--vish-primary)" className="mx-auto mb-2" />
            <div className="mb-2">Preview not available for this file type.</div>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium"
              style={{ backgroundColor: 'var(--vish-surface-variant)', color: 'var(--vish-primary)' }}
            >
              <VishIcon type="EXTERNAL" size={13} />
              Open locally
            </a>
          </div>
        )}
      </div>
    </ModalDialog>
  );
};

const GRABBER_CATEGORY_META: Record<
  GrabberMediaType,
  { color: string; bg: string; icon: VishIconType }
> = {
  Video: { color: 'var(--breeze-info)', bg: 'var(--breeze-info-bg)', icon: 'VIDEO' },
  Audio: { color: 'var(--breeze-audio)', bg: 'var(--breeze-audio-bg)', icon: 'AUDIO' },
  Image: { color: 'var(--breeze-image)', bg: 'var(--breeze-image-bg)', icon: 'IMAGES' },
  File: { color: 'var(--breeze-archive)', bg: 'var(--breeze-archive-bg)', icon: 'FILE' },
};

export const GrabberDialog: React.FC<{
  pageUrl: string;
  isIncognito: boolean;
  savedPageHtml?: string;
  disableImages?: boolean;
  disableDocuments?: boolean;
  disableAudio?: boolean;
  defaultSort?: GrabberSortMode;
  autoScan?: boolean;
  onChangeDefaultSort?: (next: GrabberSortMode) => void;
  onOpenSettings?: () => void;
  onDownloadSelected: (items: Array<{ url: string; fileName: string; type: string }>) => void;
  onShowStatus?: (msg: string) => void;
  onDismiss: () => void;
}> = ({
  pageUrl,
  isIncognito,
  savedPageHtml,
  disableImages = false,
  disableDocuments = false,
  disableAudio = false,
  defaultSort = 'quality',
  autoScan = true,
  onChangeDefaultSort,
  onOpenSettings,
  onDownloadSelected,
  onShowStatus,
  onDismiss,
}) => {
  const [activeCategory, setActiveCategory] = useState<'All' | GrabberMediaType>('All');
  const [sortBy, setSortBy] = useState<GrabberSortMode>(defaultSort);
  const [urlInput, setUrlInput] = useState(pageUrl || '');
  const [searchFilter, setSearchFilter] = useState('');
  const [isScanning, setIsScanning] = useState(autoScan && /^https?:\/\//i.test(pageUrl));
  const [scanTick, setScanTick] = useState(0);
  const [customItems, setCustomItems] = useState<GrabberItem[]>([]);
  const [sizeMap, setSizeMap] = useState<Record<string, number>>({});
  const [menuState, setMenuState] = useState<{
    item: GrabberItem;
    top: number;
    left: number;
  } | null>(null);
  const [playSubchoiceOpen, setPlaySubchoiceOpen] = useState(false);
  const [streamingItem, setStreamingItem] = useState<GrabberItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const popupRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setSortBy(defaultSort);
  }, [defaultSort]);

  // Reset active category if it gets disabled via settings
  useEffect(() => {
    if (
      (activeCategory === 'Image' && disableImages) ||
      (activeCategory === 'File' && disableDocuments) ||
      (activeCategory === 'Audio' && disableAudio)
    ) {
      setActiveCategory('All');
    }
  }, [activeCategory, disableImages, disableDocuments, disableAudio]);

  // Initial gentle auto-scan indicator when enabled
  useEffect(() => {
    if (!autoScan || !/^https?:\/\//i.test(pageUrl)) {
      setIsScanning(false);
      return;
    }
    setIsScanning(true);
    const t = window.setTimeout(() => setIsScanning(false), 550);
    return () => window.clearTimeout(t);
  }, [pageUrl, autoScan, scanTick]);

  const baseItems = useMemo<GrabberItem[]>(() => {
    if (!/^https?:\/\//i.test(pageUrl)) return [];
    const host = extractHost(pageUrl) || 'site';
    const found: GrabberItem[] = [];
    const seen = new Set<string>();

    const isAllowed = (type: GrabberMediaType) => {
      if (type === 'Image' && disableImages) return false;
      if (type === 'File' && disableDocuments) return false;
      if (type === 'Audio' && disableAudio) return false;
      return true;
    };

    const directMeta = detectMediaMeta(pageUrl);
    if (directMeta.type !== 'File' && isAllowed(directMeta.type)) {
      seen.add(pageUrl);
      found.push({
        url: pageUrl,
        ...directMeta,
        sizeBytes: null,
      });
    }

    if (savedPageHtml) {
      for (const parsed of parseSavedHtmlResources(savedPageHtml, pageUrl, {
        disableImages,
        disableDocuments,
        disableAudio,
      })) {
        if (!seen.has(parsed.url)) {
          seen.add(parsed.url);
          found.push(parsed);
        }
      }
    }

    if (!disableImages) {
      const favUrl = `${pageUrl.replace(/\/$/, '')}/favicon.ico`;
      if (!seen.has(favUrl)) {
        seen.add(favUrl);
        found.push({
          url: favUrl,
          type: 'Image',
          fileTypeLabel: 'ICO',
          mimeType: 'image/x-icon',
          fileName: `${host}-favicon.ico`,
          qualityLabel: 'Icon',
          qualityRank: 32,
          sizeBytes: null,
          hasAudio: false,
        });
      }
    }

    if (!disableDocuments && !seen.has(pageUrl)) {
      found.push({
        url: pageUrl,
        type: 'File',
        fileTypeLabel: 'HTML',
        mimeType: 'text/html',
        fileName: `${host}-page.html`,
        qualityLabel: 'Doc',
        qualityRank: 5,
        sizeBytes: savedPageHtml ? new Blob([savedPageHtml]).size : null,
        hasAudio: false,
      });
    }

    return found;
  }, [pageUrl, savedPageHtml, disableImages, disableDocuments, disableAudio]);

  const allItems = useMemo<GrabberItem[]>(() => {
    const merged = [...customItems, ...baseItems];
    const seen = new Set<string>();
    return merged
      .filter((it) => {
        if (disableImages && it.type === 'Image') return false;
        if (disableDocuments && it.type === 'File') return false;
        if (disableAudio && it.type === 'Audio') return false;
        if (seen.has(it.url)) return false;
        seen.add(it.url);
        return true;
      })
      .map((it) => ({
        ...it,
        sizeBytes: sizeMap[it.url] ?? it.sizeBytes,
      }));
  }, [baseItems, customItems, sizeMap, disableImages, disableDocuments, disableAudio]);

  // Best-effort HEAD request to populate real Content-Length when CORS allows
  useEffect(() => {
    if (!autoScan && scanTick === 0) return;
    const controller = new AbortController();
    const candidates = allItems
      .filter((it) => it.sizeBytes === null && /^https?:\/\//i.test(it.url))
      .slice(0, 10);
    if (candidates.length === 0) return;

    candidates.forEach(async (item) => {
      try {
        const res = await fetch(item.url, { method: 'HEAD', signal: controller.signal });
        const len = res.headers.get('content-length');
        const parsed = len ? parseInt(len, 10) : NaN;
        if (Number.isFinite(parsed) && parsed > 0) {
          setSizeMap((prev) => (prev[item.url] === parsed ? prev : { ...prev, [item.url]: parsed }));
        }
      } catch {
        // Expected when remote host blocks CORS HEAD requests
      }
    });

    return () => controller.abort();
  }, [allItems.length, autoScan, scanTick]);

  const categoryTabs = useMemo(() => {
    const tabs: Array<{ id: 'All' | GrabberMediaType; label: string }> = [
      { id: 'All', label: 'All' },
      { id: 'Video', label: 'Video' },
    ];
    if (!disableAudio) tabs.push({ id: 'Audio', label: 'Audio' });
    if (!disableImages) tabs.push({ id: 'Image', label: 'Image' });
    if (!disableDocuments) tabs.push({ id: 'File', label: 'Files' });
    return tabs;
  }, [disableAudio, disableImages, disableDocuments]);

  const filteredAndSorted = useMemo(() => {
    let list =
      activeCategory === 'All'
        ? allItems
        : allItems.filter((it) => it.type === activeCategory);

    const q = searchFilter.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (it) =>
          it.fileName.toLowerCase().includes(q) ||
          it.fileTypeLabel.toLowerCase().includes(q) ||
          it.qualityLabel.toLowerCase().includes(q) ||
          it.type.toLowerCase().includes(q)
      );
    }

    const sorted = [...list];
    sorted.sort((a, b) => {
      const sa = a.sizeBytes;
      const sb = b.sizeBytes;
      if (sortBy === 'quality') {
        if (b.qualityRank !== a.qualityRank) return b.qualityRank - a.qualityRank;
        return (sb ?? 0) - (sa ?? 0);
      }
      if (sa !== null && sb !== null && sa !== sb) return sb - sa;
      if (sa !== null && sb === null) return -1;
      if (sa === null && sb !== null) return 1;
      return b.qualityRank - a.qualityRank;
    });
    return sorted;
  }, [allItems, activeCategory, searchFilter, sortBy]);

  const copyLink = async (url: string, label = 'Link copied to clipboard') => {
    const ok = await safeCopyText(url);
    showToast(ok ? label : 'Could not copy link');
  };

  const shareLink = async (item: GrabberItem) => {
    if (navigator.share) {
      try {
        await navigator.share({ title: item.fileName, url: item.url });
        return;
      } catch {
        // User cancelled or share unavailable; fall back to copy
      }
    }
    await copyLink(item.url, `Link copied for "${item.fileName}"`);
  };

  const handleScanOrAdd = () => {
    const trimmed = urlInput.trim();
    if (trimmed && /^https?:\/\//i.test(trimmed) && trimmed !== pageUrl) {
      const meta = detectMediaMeta(trimmed);
      if (
        (meta.type === 'Image' && disableImages) ||
        (meta.type === 'File' && disableDocuments) ||
        (meta.type === 'Audio' && disableAudio)
      ) {
        showToast(`${meta.type} files are hidden in Grabber Settings`);
        return;
      }
      setSearchFilter('');
      setCustomItems((prev) => [{ url: trimmed, ...meta, sizeBytes: null }, ...prev.filter((x) => x.url !== trimmed)]);
      setIsScanning(true);
      setScanTick((n) => n + 1);
      window.setTimeout(() => {
        setIsScanning(false);
        showToast(`Added "${meta.fileName}"`);
      }, 420);
      return;
    }

    // If user typed a search keyword (not a URL), filter immediately
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      setSearchFilter(trimmed);
      showToast(`Filtered by "${trimmed}"`);
      return;
    }

    setSearchFilter('');
    setIsScanning(true);
    setScanTick((n) => n + 1);
    window.setTimeout(() => {
      setIsScanning(false);
      showToast('Page scan complete');
    }, 650);
  };

  const openActionSheet = (item: GrabberItem, btnEl: HTMLButtonElement) => {
    setPlaySubchoiceOpen(false);
    const popupEl = popupRef.current;
    if (!popupEl) {
      setMenuState({ item, top: 80, left: 16 });
      return;
    }
    const popupRect = popupEl.getBoundingClientRect();
    const btnRect = btnEl.getBoundingClientRect();
    const menuW = 216;
    const estMenuH = 276;

    let top = btnRect.bottom - popupRect.top + 4;
    if (top + estMenuH > popupRect.height - 12) {
      top = Math.max(12, btnRect.top - popupRect.top - estMenuH - 4);
    }
    let left = btnRect.right - popupRect.left - menuW;
    left = Math.max(10, Math.min(popupRect.width - menuW - 10, left));

    setMenuState({ item, top, left });
  };

  const closeActionSheet = () => {
    setMenuState(null);
    setPlaySubchoiceOpen(false);
  };

  const handleSortChange = (mode: GrabberSortMode) => {
    setSortBy(mode);
    onChangeDefaultSort?.(mode);
  };

  const handleDownloadOne = (item: GrabberItem) => {
    closeActionSheet();
    onDownloadSelected([{ url: item.url, fileName: item.fileName, type: item.type }]);
    showToast(`Added "${item.fileName}" to Downloads`);
    onShowStatus?.(`Downloading ${item.fileName}`);
  };

  const statusText = isScanning
    ? 'Scanning page for media...'
    : `Ready · ${filteredAndSorted.length} media detected`;

  return (
    <>
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-4"
        style={{ backgroundColor: 'var(--breeze-scrim)', backdropFilter: 'blur(4px)' }}
        onClick={onDismiss}
      >
        <div
          ref={popupRef}
          onClick={(e) => e.stopPropagation()}
          className="relative z-10 w-full max-w-[430px] h-[90vh] max-h-[820px] rounded-[28px] border overflow-hidden flex flex-col vish-dialog-pop"
          style={{
            backgroundColor: 'var(--breeze-modal)',
            borderColor: 'var(--breeze-border)',
            boxShadow: 'var(--breeze-modal-shadow)',
            color: 'var(--breeze-text)',
          }}
        >
          {/* ===== MAIN GRABBER VIEW ===== */}
          <div className="flex flex-col h-full min-h-0">
              {/* Header */}
              <div
                className="px-4 pt-3.5 pb-2.5 flex items-center justify-between border-b shrink-0"
                style={{ borderColor: 'var(--breeze-divider)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--vish-primary-soft)', color: 'var(--vish-primary)' }}
                  >
                    <VishIcon type="GRABBER" size={18} color="var(--vish-primary)" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold leading-tight truncate">Media Grabber</h2>
                    <p
                      className="text-[11px] leading-tight truncate mt-0.5"
                      style={{ color: 'var(--breeze-muted)' }}
                    >
                      {isIncognito ? 'Incognito · ' : ''}
                      {statusText}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      closeActionSheet();
                      onOpenSettings?.();
                    }}
                    aria-label="Grabber Settings in Download Settings"
                    title="Grabber Settings"
                    className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer transition-colors breeze-hover"
                    style={{
                      backgroundColor: 'var(--breeze-card)',
                      borderColor: 'var(--breeze-border)',
                      color: 'var(--breeze-section-label)',
                    }}
                  >
                    <VishIcon type="SETTINGS" size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Close Media Grabber"
                    title="Close"
                    className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer transition-colors breeze-hover"
                    style={{
                      backgroundColor: 'var(--breeze-card)',
                      borderColor: 'var(--breeze-border)',
                      color: 'var(--breeze-muted)',
                    }}
                  >
                    <VishIcon type="CLOSE" size={16} />
                  </button>
                </div>
              </div>

              {/* Top Search / URL Pill Bar */}
              <div className="px-3.5 pt-3 pb-2 shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleScanOrAdd();
                  }}
                  className="flex items-center gap-1.5 rounded-full p-1.5 border transition-colors"
                  style={{
                    backgroundColor: 'var(--breeze-card)',
                    borderColor: 'var(--breeze-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const val = urlInput.trim() || pageUrl;
                      if (!val) {
                        showToast('No link to copy');
                        return;
                      }
                      void copyLink(val);
                    }}
                    title="Copy link"
                    aria-label="Copy link"
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-opacity active:opacity-80"
                    style={{ backgroundColor: 'var(--vish-primary-soft)', color: 'var(--vish-primary)' }}
                  >
                    <VishIcon type="COPY" size={15} color="var(--vish-primary)" />
                  </button>

                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => {
                      const next = e.target.value;
                      setUrlInput(next);
                      if (!next.trim()) {
                        setSearchFilter('');
                      } else if (!/^https?:\/\//i.test(next.trim())) {
                        setSearchFilter(next);
                      } else {
                        setSearchFilter('');
                      }
                    }}
                    placeholder="Enter URL or search media..."
                    className="flex-1 min-w-0 bg-transparent outline-none text-[13px] px-1.5"
                    style={{ color: 'var(--breeze-text)' }}
                  />

                  <button
                    type="submit"
                    title="Scan page or add URL"
                    aria-label="Scan page"
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
                    style={{ backgroundColor: 'var(--vish-primary)', color: 'var(--breeze-on-accent)' }}
                  >
                    <span className={isScanning ? 'vish-spin inline-flex' : 'inline-flex'}>
                      <VishIcon type="SEARCH" size={16} color="var(--breeze-on-accent)" />
                    </span>
                  </button>
                </form>
              </div>

              {/* Category Chips */}
              <div className="px-3.5 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
                {categoryTabs.map((tab) => {
                  const active = activeCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveCategory(tab.id)}
                      className="px-3.5 py-1.5 rounded-full text-[12px] font-medium shrink-0 border cursor-pointer vish-chip"
                      style={{
                        backgroundColor: active ? 'var(--vish-primary)' : 'var(--breeze-card)',
                        color: active ? 'var(--breeze-on-accent)' : 'var(--breeze-text)',
                        borderColor: active ? 'var(--vish-primary)' : 'var(--breeze-border)',
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Sort Bar + Count */}
              <div
                className="px-4 pb-2.5 flex items-center justify-between gap-2 border-b shrink-0"
                style={{ borderColor: 'var(--breeze-divider)' }}
              >
                <span
                  className="text-[11px] font-semibold uppercase tracking-[0.07em] truncate"
                  style={{ color: 'var(--breeze-section-label)' }}
                >
                  {filteredAndSorted.length} Item{filteredAndSorted.length === 1 ? '' : 's'} Found
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] mr-0.5" style={{ color: 'var(--breeze-muted)' }}>
                    Sort:
                  </span>
                  {(['quality', 'size'] as const).map((mode) => {
                    const active = sortBy === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleSortChange(mode)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer vish-chip"
                        style={{
                          backgroundColor: active ? 'var(--vish-primary-soft)' : 'var(--breeze-card)',
                          color: active ? 'var(--vish-primary)' : 'var(--breeze-muted)',
                          borderColor: active ? 'var(--breeze-accent-border)' : 'var(--breeze-border)',
                        }}
                      >
                        {mode === 'quality' ? 'Quality' : 'File Size'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Grabbed Files List */}
              <div className="flex-1 overflow-y-auto vish-scroll px-3.5 py-3 flex flex-col gap-2.5 min-h-0">
                {filteredAndSorted.length === 0 ? (
                  <div
                    className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center"
                    style={{ color: 'var(--breeze-muted)' }}
                  >
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
                      style={{ backgroundColor: 'var(--vish-primary-soft)', color: 'var(--vish-primary)' }}
                    >
                      <VishIcon type="GRABBER" size={22} color="var(--vish-primary)" />
                    </div>
                    <p className="text-[13.5px] font-medium" style={{ color: 'var(--breeze-text)' }}>
                      No media found
                    </p>
                    <p className="text-[12px] mt-1 leading-relaxed">
                      {!/^https?:\/\//i.test(pageUrl) && customItems.length === 0
                        ? 'Open a website or paste a direct media URL above to scan.'
                        : 'Try switching tabs, clearing your search, or checking Grabber Settings.'}
                    </p>
                  </div>
                ) : (
                  filteredAndSorted.map((item) => {
                    const meta = GRABBER_CATEGORY_META[item.type];
                    return (
                      <div
                        key={item.url}
                        className="rounded-[18px] p-3 border flex items-center gap-3 transition-colors"
                        style={{
                          backgroundColor: 'var(--breeze-card)',
                          borderColor: 'var(--breeze-border)',
                        }}
                      >
                        {/* Colorful File Type Icon */}
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: meta.bg, color: meta.color }}
                        >
                          <VishIcon type={meta.icon} size={20} color={meta.color} />
                        </div>

                        {/* File Details */}
                        <div className="flex-1 min-w-0">
                          <p
                            className="text-[13px] font-medium truncate leading-snug"
                            style={{ color: 'var(--breeze-text)' }}
                          >
                            {item.fileName}
                          </p>
                          <div className="flex items-center flex-wrap gap-1.5 mt-1">
                            <span
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none"
                              style={{ backgroundColor: meta.bg, color: meta.color }}
                            >
                              {item.fileTypeLabel}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-medium leading-none"
                              style={{
                                backgroundColor: 'var(--vish-primary-soft)',
                                color: 'var(--breeze-section-label)',
                              }}
                            >
                              {item.qualityLabel}
                            </span>
                            <span
                              className="text-[11px] tabular-nums"
                              style={{ color: 'var(--breeze-muted)' }}
                            >
                              {formatGrabberSize(item.sizeBytes)}
                            </span>
                            {item.type === 'Video' &&
                              (item.hasAudio ? (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium leading-none"
                                  style={{
                                    backgroundColor: 'var(--breeze-success-bg)',
                                    color: 'var(--breeze-success)',
                                  }}
                                >
                                  <VishIcon type="VOLUME_UP" size={10} color="var(--breeze-success)" />
                                  Audio
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium leading-none"
                                  style={{
                                    backgroundColor: 'var(--breeze-danger-bg)',
                                    color: 'var(--breeze-danger)',
                                  }}
                                >
                                  <VishIcon type="VOLUME_OFF" size={10} color="var(--breeze-danger)" />
                                  No Audio
                                </span>
                              ))}
                          </div>
                        </div>

                        {/* 3-Dots Menu Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openActionSheet(item, e.currentTarget);
                          }}
                          aria-label={`More options for ${item.fileName}`}
                          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors breeze-hover"
                          style={{ color: 'var(--breeze-muted)' }}
                        >
                          <VishIcon type="MORE_VERT" size={18} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
          </div>

          {/* Anchored 3-Dots Compact Popup Menu */}
          {menuState && (
            <>
              <div
                className="absolute inset-0 z-30"
                style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}
                onClick={closeActionSheet}
              />
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute z-40 w-[216px] rounded-2xl p-1.5 border shadow-2xl vish-popover-right"
                style={{
                  top: menuState.top,
                  left: menuState.left,
                  backgroundColor: 'var(--breeze-card)',
                  borderColor: 'var(--breeze-border)',
                  boxShadow: 'var(--breeze-modal-shadow)',
                }}
              >
                <div
                  className="px-2.5 py-1.5 mb-1 border-b"
                  style={{ borderColor: 'var(--breeze-divider)' }}
                >
                  <p className="text-[12px] font-semibold truncate">{menuState.item.fileName}</p>
                  <p className="text-[10.5px] truncate mt-0.5" style={{ color: 'var(--breeze-muted)' }}>
                    {menuState.item.fileTypeLabel} · {menuState.item.qualityLabel} ·{' '}
                    {formatGrabberSize(menuState.item.sizeBytes)}
                  </p>
                </div>

                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => setPlaySubchoiceOpen((v) => !v)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer breeze-row-hover transition-colors"
                  >
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--breeze-info-bg)', color: 'var(--breeze-info)' }}
                    >
                      <VishIcon type="PLAY" size={13} color="var(--breeze-info)" />
                    </span>
                    <span className="text-[12.5px] font-medium flex-1">Play</span>
                    <VishIcon
                      type={playSubchoiceOpen ? 'ARROW_UP' : 'ARROW_DOWN'}
                      size={13}
                      color="var(--breeze-muted)"
                    />
                  </button>

                  {playSubchoiceOpen && (
                    <div className="px-1 pb-1 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const target = menuState.item;
                          closeActionSheet();
                          setStreamingItem(target);
                        }}
                        className="py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-opacity active:opacity-85"
                        style={{
                          backgroundColor: 'var(--vish-primary)',
                          color: 'var(--breeze-on-accent)',
                        }}
                      >
                        Built-in
                      </button>
                      <a
                        href={menuState.item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          const name = menuState.item.fileName;
                          closeActionSheet();
                          showToast(`Opening "${name}" in Local Player`);
                        }}
                        className="py-1.5 px-2 rounded-lg text-[11px] font-medium border text-center cursor-pointer breeze-hover transition-colors"
                        style={{
                          backgroundColor: 'var(--breeze-input)',
                          borderColor: 'var(--breeze-border)',
                          color: 'var(--breeze-text)',
                        }}
                      >
                        Local
                      </a>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDownloadOne(menuState.item)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer breeze-row-hover transition-colors"
                  >
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--vish-primary-soft)', color: 'var(--vish-primary)' }}
                    >
                      <VishIcon type="DOWNLOADS" size={13} color="var(--vish-primary)" />
                    </span>
                    <span className="text-[12.5px] font-medium">Download</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const url = menuState.item.url;
                      closeActionSheet();
                      void copyLink(url);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer breeze-row-hover transition-colors"
                  >
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--breeze-archive-bg)', color: 'var(--breeze-archive)' }}
                    >
                      <VishIcon type="LINK" size={13} color="var(--breeze-archive)" />
                    </span>
                    <span className="text-[12.5px] font-medium">Copy link</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = menuState.item;
                      closeActionSheet();
                      void shareLink(target);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer breeze-row-hover transition-colors"
                  >
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--breeze-success-bg)', color: 'var(--breeze-success)' }}
                    >
                      <VishIcon type="SHARE" size={13} color="var(--breeze-success)" />
                    </span>
                    <span className="text-[12.5px] font-medium">Share</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* In-Popup Toast Notification */}
          {toastMsg && (
            <div
              className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border text-[12px] font-medium shadow-xl whitespace-nowrap max-w-[90%] truncate vish-fade-in pointer-events-none"
              style={{
                backgroundColor: 'var(--breeze-toast-bg)',
                borderColor: 'var(--breeze-border)',
                color: 'var(--breeze-toast-text)',
              }}
            >
              {toastMsg}
            </div>
          )}
        </div>
      </div>

      {streamingItem && (
        <InbuiltMediaPlayerModal
          item={streamingItem}
          onCopy={() => void copyLink(streamingItem.url)}
          onDownload={() => {
            onDownloadSelected([{ url: streamingItem.url, fileName: streamingItem.fileName, type: streamingItem.type }]);
            setStreamingItem(null);
            showToast(`Added "${streamingItem.fileName}" to Downloads`);
            onShowStatus?.(`Downloading ${streamingItem.fileName}`);
          }}
          onDismiss={() => setStreamingItem(null)}
        />
      )}
    </>
  );
};

export const SiteCookiesDialog: React.FC<{
  url: string;
  isIncognito: boolean;
  onDismiss: () => void;
}> = ({ url, isIncognito, onDismiss }) => {
  const host = extractHost(url) || '';
  const [cookies, setCookies] = useState(() => localStore.loadCookiesForHost(host));
  return (
    <ModalDialog
      title={`Cookies · ${host || 'Site'}`}
      onDismiss={onDismiss}
      footer={
        <>
          <button type="button" onClick={onDismiss} className="px-3 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn">
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              localStore.clearCookiesForHost(host);
              setCookies([]);
            }}
            className="px-3 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn"
            style={{ color: 'var(--vish-primary)' }}
          >
            Clear cookies
          </button>
        </>
      }
    >
      <p className="text-[11px] mb-3" style={{ color: 'var(--vish-on-surface-variant)' }}>
        {isIncognito
          ? 'Incognito profile cookies (isolated). Cross-origin cookies are blocked by the browser sandbox.'
          : 'Site cookies stored in Breeze Browser local profile. Cross-origin HttpOnly cookies are hidden by the browser.'}
      </p>
      {cookies.length === 0 ? (
        <p className="text-[13px]">No accessible cookies for this URL.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {cookies.map((c) => (
            <div key={c.name}>
              <div className="font-medium text-[13px]">{c.name}</div>
              <div className="text-[11px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
                Domain: {host} · Value: {c.value.slice(0, 48)}
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalDialog>
  );
};

export const SiteCertificateDialog: React.FC<{
  url: string;
  onDismiss: () => void;
}> = ({ url, onDismiss }) => {
  const host = extractHost(url) || '—';
  const isHttps = /^https:\/\//i.test(url);
  return (
    <ModalDialog
      title="Certificate"
      onDismiss={onDismiss}
      footer={
        <button
          type="button"
          onClick={onDismiss}
          className="px-3 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn"
          style={{ color: 'var(--vish-primary)' }}
        >
          Close
        </button>
      }
    >
      <div className="flex flex-col gap-2">
        <div
          className="text-[14px] font-medium"
          style={{ color: isHttps ? 'var(--vish-primary)' : 'var(--vish-error)' }}
        >
          {isHttps ? 'Connection: HTTPS (Encrypted)' : 'Connection: Not encrypted (HTTP)'}
        </div>
        <div className="text-[13px]">Host: {host}</div>
        <p className="text-[12px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
          {isHttps
            ? 'TLS certificate chain is verified directly by the host browser engine.'
            : 'No TLS certificate is used on unencrypted HTTP connections.'}
        </p>
      </div>
    </ModalDialog>
  );
};

export const AddBookmarkDialog: React.FC<{
  initialTitle: string;
  initialUrl: string;
  onSave: (title: string, url: string, folder: string, addToHome: boolean) => void;
  onDismiss: () => void;
}> = ({ initialTitle, initialUrl, onSave, onDismiss }) => {
  const [title, setTitle] = useState(initialTitle);
  const [url, setUrl] = useState(initialUrl);
  const [folder, setFolder] = useState('Root folder');
  const [addToHome, setAddToHome] = useState(false);

  return (
    <ModalDialog
      title="Add bookmark"
      onDismiss={onDismiss}
      footer={
        <>
          <button type="button" onClick={onDismiss} className="px-3 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn">
            Cancel
          </button>
          <button
            type="button"
            disabled={!url.trim()}
            onClick={() => onSave(title, url, folder, addToHome)}
            className="px-3 py-1.5 rounded-lg text-[14px] font-medium cursor-pointer vish-icon-btn disabled:opacity-40"
            style={{ color: 'var(--vish-primary)' }}
          >
            Save
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
          style={{ borderColor: 'var(--vish-outline)' }}
        />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
          className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
          style={{ borderColor: 'var(--vish-outline)' }}
        />
        <input
          value={folder}
          onChange={(e) => setFolder(e.target.value)}
          placeholder="Folder"
          className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
          style={{ borderColor: 'var(--vish-outline)' }}
        />
        <label className="flex items-center gap-2 text-[13px] cursor-pointer">
          <input
            type="checkbox"
            checked={addToHome}
            onChange={(e) => setAddToHome(e.target.checked)}
          />
          <span>Also add to homepage speed dial</span>
        </label>
      </div>
    </ModalDialog>
  );
};

export function formatTime12h(hhmm: string): string {
  const [rawH, rawM] = (hhmm || '02:00').split(':');
  const h24 = Math.max(0, Math.min(23, Number.parseInt(rawH || '2', 10) || 0));
  const m = Math.max(0, Math.min(59, Number.parseInt(rawM || '0', 10) || 0));
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

export const AnalogClockTimeDialog: React.FC<{
  value: string;
  title?: string;
  onConfirm: (hhmm: string) => void;
  onDismiss: () => void;
}> = ({ value, title = 'Select schedule time', onConfirm, onDismiss }) => {
  const parsed = useMemo(() => {
    const [rawH, rawM] = (value || '02:00').split(':');
    const h24 = Math.max(0, Math.min(23, Number.parseInt(rawH || '2', 10) || 0));
    const m = Math.max(0, Math.min(59, Number.parseInt(rawM || '0', 10) || 0));
    return {
      h12: h24 % 12 === 0 ? 12 : h24 % 12,
      m,
      ampm: (h24 >= 12 ? 'PM' : 'AM') as 'AM' | 'PM',
    };
  }, [value]);

  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const [hour12, setHour12] = useState(parsed.h12);
  const [minute, setMinute] = useState(parsed.m);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>(parsed.ampm);
  const [dialDragging, setDialDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const updateFromClientPos = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
    if (mode === 'hour') {
      const idx = Math.round(deg / 30) % 12;
      setHour12(idx === 0 ? 12 : idx);
    } else {
      const mVal = Math.round(deg / 6) % 60;
      setMinute(mVal);
    }
  };

  const angleDeg = mode === 'hour' ? (hour12 % 12) * 30 : minute * 6;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const handRadius = 84;
  const tipX = 120 + handRadius * Math.cos(rad);
  const tipY = 120 + handRadius * Math.sin(rad);

  const handleConfirm = () => {
    const h24 = ampm === 'AM' ? (hour12 === 12 ? 0 : hour12) : hour12 === 12 ? 12 : hour12 + 12;
    onConfirm(`${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 vish-fade-in"
      style={{ backgroundColor: 'var(--vish-scrim)' }}
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[330px] rounded-[24px] p-5 shadow-2xl border vish-modal-in"
        style={{
          backgroundColor: 'var(--vish-surface)',
          borderColor: 'rgba(154,160,166,0.2)',
          color: 'var(--vish-on-surface)',
        }}
      >
        <div
          className="text-[12px] font-medium mb-3 tracking-wide"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          {title}
        </div>

        {/* Digital Readout + AM/PM Switch */}
        <div className="flex items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode('hour')}
              className="w-[68px] h-[54px] rounded-xl text-[30px] font-medium flex items-center justify-center tabular-nums cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  mode === 'hour' ? 'var(--vish-primary-soft)' : 'var(--vish-surface-variant)',
                color: mode === 'hour' ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
              }}
            >
              {String(hour12).padStart(2, '0')}
            </button>
            <span className="text-[28px] font-medium pb-1" style={{ color: 'var(--vish-on-surface-variant)' }}>
              :
            </span>
            <button
              type="button"
              onClick={() => setMode('minute')}
              className="w-[68px] h-[54px] rounded-xl text-[30px] font-medium flex items-center justify-center tabular-nums cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  mode === 'minute' ? 'var(--vish-primary-soft)' : 'var(--vish-surface-variant)',
                color: mode === 'minute' ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
              }}
            >
              {String(minute).padStart(2, '0')}
            </button>
          </div>

          <div
            className="flex flex-col rounded-xl overflow-hidden border"
            style={{ borderColor: 'var(--vish-outline)' }}
          >
            {(['AM', 'PM'] as const).map((period) => {
              const active = ampm === period;
              return (
                <button
                  key={period}
                  type="button"
                  onClick={() => setAmpm(period)}
                  className="px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--vish-primary-soft)' : 'transparent',
                    color: active ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)',
                  }}
                >
                  {period}
                </button>
              );
            })}
          </div>
        </div>

        {/* Analog Watch Face */}
        <div className="flex justify-center mb-4">
          <svg
            ref={svgRef}
            width="240"
            height="240"
            viewBox="0 0 240 240"
            className="touch-none select-none cursor-pointer"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDialDragging(true);
              updateFromClientPos(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!dialDragging) return;
              updateFromClientPos(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (!dialDragging) return;
              updateFromClientPos(e.clientX, e.clientY);
              setDialDragging(false);
              if (mode === 'hour') {
                setMode('minute');
              }
            }}
            onPointerCancel={() => setDialDragging(false)}
          >
            <circle cx="120" cy="120" r="112" fill="var(--vish-surface-variant)" />
            {/* Subtle minute tick ring */}
            {Array.from({ length: 12 }, (_, i) => {
              const tickRad = ((i * 30 - 90) * Math.PI) / 180;
              return (
                <line
                  key={i}
                  x1={120 + 104 * Math.cos(tickRad)}
                  y1={120 + 104 * Math.sin(tickRad)}
                  x2={120 + 108 * Math.cos(tickRad)}
                  y2={120 + 108 * Math.sin(tickRad)}
                  stroke="rgba(154,160,166,0.35)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Clock Hand + Selector Circle */}
            <line
              x1="120"
              y1="120"
              x2={tipX}
              y2={tipY}
              stroke="var(--vish-primary)"
              strokeWidth="2.4"
              strokeLinecap="round"
              style={{ transition: dialDragging ? 'none' : 'all 170ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            <circle cx="120" cy="120" r="4" fill="var(--vish-primary)" />
            <circle
              cx={tipX}
              cy={tipY}
              r="18"
              fill="var(--vish-primary)"
              style={{ transition: dialDragging ? 'none' : 'all 170ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            {mode === 'minute' && minute % 5 !== 0 && (
              <circle cx={tipX} cy={tipY} r="3" fill="#10131C" />
            )}

            {/* Numbers around dial */}
            {Array.from({ length: 12 }, (_, i) => {
              const val = mode === 'hour' ? (i === 0 ? 12 : i) : i * 5;
              const numAngle = mode === 'hour' ? i * 30 : i * 30;
              const numRad = ((numAngle - 90) * Math.PI) / 180;
              const nx = 120 + handRadius * Math.cos(numRad);
              const ny = 120 + handRadius * Math.sin(numRad);
              const isSelected = mode === 'hour' ? hour12 === val : minute === val;
              return (
                <text
                  key={val}
                  x={nx}
                  y={ny}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="14"
                  fontWeight={isSelected ? '700' : '500'}
                  fill={isSelected ? '#10131C' : 'var(--vish-on-surface)'}
                  style={{ pointerEvents: 'none' }}
                >
                  {mode === 'hour' ? val : String(val).padStart(2, '0')}
                </text>
              );
            })}
          </svg>
        </div>

        {/* Mode hint & Action buttons */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'hour' ? 'minute' : 'hour'))}
            className="px-2.5 py-1.5 rounded-lg text-[12px] cursor-pointer vish-icon-btn"
            style={{ color: 'var(--vish-on-surface-variant)' }}
          >
            {mode === 'hour' ? 'Switch to minutes' : 'Switch to hours'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDismiss}
              className="px-3 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-3.5 py-1.5 rounded-lg text-[14px] font-medium cursor-pointer vish-icon-btn"
              style={{ color: 'var(--vish-primary)' }}
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DownloadSchedulerDialog: React.FC<{
  pending: PendingDownloadRequest;
  defaultScheduleTime?: string;
  onStartNow: (url: string, fileName: string, mimeType: string) => void;
  onSchedule: (url: string, fileName: string, mimeType: string, whenMs: number, label: string) => void;
  onDismiss: () => void;
}> = ({ pending, defaultScheduleTime = '02:00', onStartNow, onSchedule, onDismiss }) => {
  const initialSchedule = useMemo(() => {
    const [rawH, rawM] = (defaultScheduleTime || '02:00').split(':');
    const h24 = Math.max(0, Math.min(23, Number.parseInt(rawH || '2', 10) || 0));
    const m = Math.max(0, Math.min(59, Number.parseInt(rawM || '0', 10) || 0));
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h24, m, 0);
    if (target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    const yyyy = target.getFullYear();
    const mm = String(target.getMonth() + 1).padStart(2, '0');
    const dd = String(target.getDate()).padStart(2, '0');
    return {
      dateStr: `${yyyy}-${mm}-${dd}`,
      timeHhmm: `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    };
  }, [defaultScheduleTime]);

  const [url, setUrl] = useState(pending.url);
  const [fileName, setFileName] = useState(pending.suggestedName);
  const [showSchedule, setShowSchedule] = useState(false);
  const [dateStr, setDateStr] = useState(initialSchedule.dateStr);
  const [timeHhmm, setTimeHhmm] = useState(initialSchedule.timeHhmm);
  const [showAnalogClock, setShowAnalogClock] = useState(false);

  const handleSchedule = () => {
    const dt = new Date(`${dateStr}T${timeHhmm}:00`);
    const label = `${dateStr} ${formatTime12h(timeHhmm)}`;
    onSchedule(url.trim(), fileName.trim(), pending.mimeType, dt.getTime(), label);
  };

  return (
    <>
      <ModalDialog
        title={showSchedule ? 'Schedule download' : 'New download'}
        onDismiss={onDismiss}
        footer={
          <>
            <button type="button" onClick={onDismiss} className="px-3 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn">
              Cancel
            </button>
            {showSchedule ? (
              <button
                type="button"
                onClick={handleSchedule}
                className="px-3 py-1.5 rounded-lg text-[14px] font-medium cursor-pointer vish-icon-btn"
                style={{ color: 'var(--vish-primary)' }}
              >
                Schedule
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowSchedule(true)}
                  className="px-3 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn"
                >
                  Schedule
                </button>
                <button
                  type="button"
                  disabled={!/^https?:\/\//i.test(url.trim())}
                  onClick={() => onStartNow(url.trim(), fileName.trim(), pending.mimeType)}
                  className="px-3 py-1.5 rounded-lg text-[14px] font-medium cursor-pointer vish-icon-btn disabled:opacity-40"
                  style={{ color: 'var(--vish-primary)' }}
                >
                  Download
                </button>
              </>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
            style={{ borderColor: 'var(--vish-outline)' }}
          />
          <input
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="File name"
            className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
            style={{ borderColor: 'var(--vish-outline)' }}
          />
          {showSchedule && (
            <div className="flex flex-col gap-2.5 pt-1">
              <label className="text-[12px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
                Date
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
                  style={{ borderColor: 'var(--vish-outline)' }}
                />
              </label>
              <div>
                <div className="text-[12px] mb-1" style={{ color: 'var(--vish-on-surface-variant)' }}>
                  Time
                </div>
                <button
                  type="button"
                  onClick={() => setShowAnalogClock(true)}
                  className="w-full px-3.5 py-2.5 rounded-lg border flex items-center justify-between cursor-pointer vish-row-interactive"
                  style={{
                    borderColor: 'var(--vish-outline)',
                    backgroundColor: 'var(--vish-surface-variant)',
                  }}
                >
                  <span className="flex items-center gap-2 text-[14px] font-medium tabular-nums">
                    <VishIcon type="HISTORY" size={17} color="var(--vish-primary)" />
                    {formatTime12h(timeHhmm)}
                  </span>
                  <span className="text-[12px]" style={{ color: 'var(--vish-primary)' }}>
                    Analog clock
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </ModalDialog>
      {showAnalogClock && (
        <AnalogClockTimeDialog
          value={timeHhmm}
          onConfirm={(hhmm) => {
            setTimeHhmm(hhmm);
            setShowAnalogClock(false);
          }}
          onDismiss={() => setShowAnalogClock(false)}
        />
      )}
    </>
  );
};

export interface ClearDataOptions {
  range: 'hour' | 'day' | 'week' | 'month' | 'all';
  cookies: boolean;
  loginStatus: boolean;
  history: boolean;
  cache: boolean;
  searchHistory: boolean;
  downloads: boolean;
}

export const ClearDataDialog: React.FC<{
  onConfirm: (opts: ClearDataOptions) => void;
  onDismiss: () => void;
}> = ({ onConfirm, onDismiss }) => {
  const [range, setRange] = useState<ClearDataOptions['range']>('all');
  const [cookies, setCookies] = useState(true);
  const [loginStatus, setLoginStatus] = useState(false);
  const [history, setHistory] = useState(true);
  const [cache, setCache] = useState(true);
  const [searchHistory, setSearchHistory] = useState(true);
  const [downloads, setDownloads] = useState(false);

  const rangeOptions: Array<{ key: ClearDataOptions['range']; label: string }> = [
    { key: 'hour', label: 'Last hour' },
    { key: 'day', label: 'Last 24 hours' },
    { key: 'week', label: 'Last 7 days' },
    { key: 'month', label: 'Last 4 weeks' },
    { key: 'all', label: 'All time' },
  ];

  const items: Array<{
    key: string;
    label: string;
    subtitle: string;
    checked: boolean;
    onChange: (v: boolean) => void;
  }> = [
    {
      key: 'history',
      label: 'History',
      subtitle: 'Clears visited sites from your history list',
      checked: history,
      onChange: setHistory,
    },
    {
      key: 'searchHistory',
      label: 'Search history',
      subtitle: 'Clears saved search bar queries & suggestions',
      checked: searchHistory,
      onChange: setSearchHistory,
    },
    {
      key: 'cookies',
      label: 'Cookies',
      subtitle: 'Clears local site cookies and trackers',
      checked: cookies,
      onChange: setCookies,
    },
    {
      key: 'loginStatus',
      label: 'Login status',
      subtitle: 'Clears stored site login sessions',
      checked: loginStatus,
      onChange: setLoginStatus,
    },
    {
      key: 'cache',
      label: 'App cache',
      subtitle: 'Frees cached data and temporary web storage',
      checked: cache,
      onChange: setCache,
    },
    {
      key: 'downloads',
      label: 'Downloads from app and storage',
      subtitle: 'Removes download records from Breeze Browser list',
      checked: downloads,
      onChange: setDownloads,
    },
  ];

  const anySelected = cookies || loginStatus || history || cache || searchHistory || downloads;

  return (
    <ModalDialog
      title={
        <div className="flex items-center gap-2.5">
          <VishIcon type="TRASH" size={19} color="var(--vish-error)" />
          <span>Delete browsing data</span>
        </div>
      }
      onDismiss={onDismiss}
      footer={
        <>
          <button
            type="button"
            onClick={onDismiss}
            className="px-3.5 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!anySelected}
            onClick={() => {
              onConfirm({ range, cookies, loginStatus, history, cache, searchHistory, downloads });
              onDismiss();
            }}
            className="px-4 py-1.5 rounded-lg text-[14px] font-medium cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'rgba(242,139,130,0.16)',
              color: 'var(--vish-error)',
            }}
          >
            Delete
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div>
          <div className="text-[11px] font-medium mb-1.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
            TIME RANGE
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rangeOptions.map((opt) => {
              const active = range === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRange(opt.key)}
                  className="px-2.5 py-1.5 rounded-lg text-[12px] cursor-pointer vish-chip"
                  style={{
                    backgroundColor: active ? 'var(--vish-primary-soft)' : 'var(--vish-surface-variant)',
                    color: active ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)',
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          {items.map((item) => (
            <label
              key={item.key}
              className="flex items-start gap-3 px-2.5 py-2.5 rounded-xl cursor-pointer vish-row-interactive"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                className="mt-0.5 shrink-0 cursor-pointer accent-[var(--vish-primary)]"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium leading-tight">{item.label}</div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                  {item.subtitle}
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>
    </ModalDialog>
  );
};

export const TRANSLATE_LANGUAGES: Array<{ label: string; code: string }> = [
  { label: 'English', code: 'en' },
  { label: 'Hindi', code: 'hi' },
  { label: 'Spanish', code: 'es' },
  { label: 'French', code: 'fr' },
  { label: 'German', code: 'de' },
  { label: 'Arabic', code: 'ar' },
  { label: 'Japanese', code: 'ja' },
  { label: 'Chinese', code: 'zh-CN' },
  { label: 'Portuguese', code: 'pt' },
  { label: 'Russian', code: 'ru' },
];

export const TranslatePageDialog: React.FC<{
  pageUrl: string;
  targetLang: string;
  onSelectTargetLang: (lang: string) => void;
  onOpenInTab: (translateUrl: string) => void;
  onShowStatus: (msg: string) => void;
  onDismiss: () => void;
}> = ({ pageUrl, targetLang, onSelectTargetLang, onOpenInTab, onShowStatus, onDismiss }) => {
  const isValidPage = /^https?:\/\//i.test(pageUrl);
  const langMeta =
    TRANSLATE_LANGUAGES.find((l) => l.label === targetLang) ?? TRANSLATE_LANGUAGES[0];
  const translateUrl = isValidPage
    ? `https://translate.google.com/translate?sl=auto&tl=${encodeURIComponent(langMeta.code)}&u=${encodeURIComponent(pageUrl)}`
    : '';

  return (
    <ModalDialog
      title={
        <div className="flex items-center gap-2.5">
          <VishIcon type="TRANSLATE" size={19} color="var(--vish-primary)" />
          <span>Translate page</span>
        </div>
      }
      onDismiss={onDismiss}
      footer={
        <>
          <button
            type="button"
            onClick={onDismiss}
            className="px-3 py-1.5 rounded-lg text-[14px] cursor-pointer vish-icon-btn"
          >
            Close
          </button>
          {isValidPage && (
            <button
              type="button"
              onClick={() => {
                onOpenInTab(translateUrl);
                onDismiss();
              }}
              className="px-3.5 py-1.5 rounded-lg text-[14px] font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--vish-primary)',
                color: 'var(--vish-on-primary)',
              }}
            >
              Translate
            </button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div
          className="px-3 py-2 rounded-xl text-[12px] truncate"
          style={{
            backgroundColor: 'var(--vish-surface-variant)',
            color: isValidPage ? 'var(--vish-on-surface)' : 'var(--vish-on-surface-variant)',
          }}
        >
          {isValidPage ? pageUrl : 'Open a website to translate it'}
        </div>

        <div>
          <div className="text-[11px] font-medium mb-1.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
            TARGET LANGUAGE
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {TRANSLATE_LANGUAGES.map((lang) => {
              const active = lang.label === langMeta.label;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => onSelectTargetLang(lang.label)}
                  className="px-3 py-2 rounded-xl text-left text-[13px] flex items-center justify-between cursor-pointer vish-chip"
                  style={{
                    backgroundColor: active ? 'var(--vish-primary-soft)' : 'var(--vish-surface-variant)',
                    color: active ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  <span>{lang.label}</span>
                  {active && <VishIcon type="CHECK_CIRCLE" size={14} color="var(--vish-primary)" />}
                </button>
              );
            })}
          </div>
        </div>

        {isValidPage && (
          <div className="flex items-center gap-2 pt-1">
            <a
              href={translateUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onDismiss}
              className="flex-1 px-3 py-2 rounded-xl text-[13px] font-medium flex items-center justify-center gap-1.5 vish-row-interactive"
              style={{
                backgroundColor: 'var(--vish-surface-variant)',
                color: 'var(--vish-primary)',
              }}
            >
              <VishIcon type="EXTERNAL" size={14} />
              Open in Google Translate
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(translateUrl)
                  .then(() => onShowStatus('Translated link copied'))
                  .catch(() => onShowStatus('Could not copy link'));
              }}
              className="px-3 py-2 rounded-xl text-[13px] cursor-pointer vish-row-interactive flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--vish-surface-variant)' }}
              aria-label="Copy translated link"
              title="Copy translated link"
            >
              <VishIcon type="COPY" size={14} />
            </button>
          </div>
        )}
      </div>
    </ModalDialog>
  );
};

export const UpdateAvailableDialog: React.FC<{
  release: AppReleaseInfo;
  onUpdateNow: (release: AppReleaseInfo) => void;
  onLater: (release: AppReleaseInfo) => void;
  onOpenUpdatesPage?: () => void;
}> = ({ release, onUpdateNow, onLater, onOpenUpdatesPage }) => (
  <div
    className="fixed inset-0 z-[72] flex items-center justify-center p-4 vish-fade-in"
    style={{ backgroundColor: 'var(--breeze-scrim)' }}
    onClick={() => onLater(release)}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-[390px] rounded-[28px] border overflow-hidden max-h-[86vh] flex flex-col vish-modal-in"
      style={{
        backgroundColor: 'var(--breeze-modal)',
        borderColor: 'var(--breeze-border)',
        boxShadow: 'var(--breeze-modal-shadow)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Update available"
    >
      {/* Hero Banner */}
      <div
        className="px-5 pt-5 pb-4 flex flex-col items-center text-center relative border-b"
        style={{
          background:
            'radial-gradient(120% 90% at 50% 0%, var(--vish-primary-soft) 0%, transparent 72%)',
          borderColor: 'var(--breeze-divider)',
        }}
      >
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-[0.08em] mb-3 border"
          style={{
            backgroundColor: 'var(--vish-primary-soft)',
            borderColor: 'var(--breeze-accent-border)',
            color: 'var(--vish-primary)',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: 'var(--vish-primary)' }}
          />
          {release.isPreview ? 'Update Window Preview' : 'Update Available'}
        </div>
        <BreezeAppIcon size={58} glow />
        <h2
          className="mt-3 text-[20px] font-bold tracking-[-0.02em] leading-tight"
          style={{ color: 'var(--vish-on-surface)' }}
        >
          {release.title}
        </h2>
        <div className="mt-2 inline-flex items-center gap-2 text-[12.5px] font-semibold">
          <span
            className="px-2.5 py-0.5 rounded-full border tabular-nums"
            style={{
              backgroundColor: 'var(--breeze-subtle-fill)',
              borderColor: 'var(--breeze-border)',
              color: 'var(--vish-on-surface-variant)',
            }}
          >
            v{APP_VERSION}
          </span>
          <span style={{ color: 'var(--vish-on-surface-variant)' }}>→</span>
          <span
            className="px-2.5 py-0.5 rounded-full tabular-nums"
            style={{
              backgroundColor: 'var(--vish-primary)',
              color: 'var(--vish-on-primary)',
            }}
          >
            v{release.version}
          </span>
        </div>
        <div
          className="mt-1.5 text-[11.5px] font-medium"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          {release.releaseDate}
        </div>
      </div>

      {/* Release Notes Body */}
      <div className="flex-1 min-h-0 overflow-y-auto vish-scroll px-5 py-4 flex flex-col gap-4">
        <p
          className="text-[13.5px] leading-relaxed"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          {release.summary}
        </p>

        {release.newFeatures.length > 0 && (
          <div>
            <div
              className="text-[11px] font-bold uppercase tracking-[0.08em] mb-2"
              style={{ color: 'var(--vish-primary)' }}
            >
              New features
            </div>
            <div
              className="rounded-[18px] border p-3.5 flex flex-col gap-2.5"
              style={{
                backgroundColor: 'var(--vish-surface)',
                borderColor: 'var(--breeze-border)',
              }}
            >
              {release.newFeatures.map((feat, idx) => (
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
                  <span style={{ color: 'var(--vish-on-surface)' }}>{feat}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {release.improvements.length > 0 && (
          <div>
            <div
              className="text-[11px] font-bold uppercase tracking-[0.08em] mb-2"
              style={{ color: 'var(--vish-on-surface-variant)' }}
            >
              Improvements & fixes
            </div>
            <ul className="flex flex-col gap-1.5 pl-1">
              {release.improvements.map((imp, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-[12.5px] leading-snug"
                  style={{ color: 'var(--vish-on-surface-variant)' }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0 mt-[6px]"
                    style={{ backgroundColor: 'var(--vish-primary)' }}
                  />
                  <span>{imp}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div
        className="px-5 py-3.5 border-t flex flex-col gap-2 shrink-0"
        style={{ borderColor: 'var(--breeze-divider)' }}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onLater(release)}
            className="flex-1 h-11 rounded-full border text-[13.5px] font-semibold cursor-pointer transition-all active:scale-95"
            style={{
              backgroundColor: 'var(--vish-surface)',
              borderColor: 'var(--breeze-border)',
              color: 'var(--vish-on-surface)',
            }}
          >
            {release.isPreview ? 'Close' : 'Later'}
          </button>
          <button
            type="button"
            onClick={() => onUpdateNow(release)}
            className="flex-1 h-11 rounded-full text-[13.5px] font-semibold cursor-pointer transition-all active:scale-95 inline-flex items-center justify-center gap-1.5"
            style={{
              backgroundColor: 'var(--vish-primary)',
              color: 'var(--vish-on-primary)',
            }}
          >
            <VishIcon type="DOWNLOADS" size={15} color="currentColor" />
            {release.isPreview ? 'Open Updates' : 'Update now'}
          </button>
        </div>
        {!release.isPreview && onOpenUpdatesPage && (
          <button
            type="button"
            onClick={onOpenUpdatesPage}
            className="text-[12px] font-medium py-1 cursor-pointer hover:underline"
            style={{ color: 'var(--vish-on-surface-variant)' }}
          >
            View full changelog in Settings
          </button>
        )}
      </div>
    </div>
  </div>
);
