import React, { useEffect, useRef, useState } from 'react';
import { BreezeVideoPlayer } from './BreezeVideoPlayer';
import { VishIcon } from './VishIcon';

interface VideoPlayerModalProps {
  isIncognito?: boolean;
  gesturesEnabled?: boolean;
  onShowStatus?: (msg: string) => void;
  onOpenInBrowser?: (url: string) => void;
  onDismiss: () => void;
}

function extractPlayableUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  if (match) return match[0];
  if (/^(blob:|data:|file:)/i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

function deriveVideoTitle(src: string, explicitName?: string): string {
  if (explicitName) return explicitName;
  try {
    const parsed = new URL(src);
    const lastSeg = parsed.pathname.split('/').filter(Boolean).pop();
    if (lastSeg) return decodeURIComponent(lastSeg);
    return parsed.hostname;
  } catch {
    return 'Video stream';
  }
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  isIncognito = false,
  gesturesEnabled = true,
  onShowStatus,
  onOpenInBrowser,
  onDismiss,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [activeSrc, setActiveSrc] = useState<string | null>(null);
  const [activeTitle, setActiveTitle] = useState('');
  const [isLocalFile, setIsLocalFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const revokeObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokeObjectUrl();
    };
  }, []);

  useEffect(() => {
    if (activeSrc) return; // BreezeVideoPlayer handles Escape itself
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSrc, onDismiss]);

  const handlePasteClipboard = async () => {
    setErrorMsg(null);
    try {
      if (!navigator.clipboard?.readText) {
        setErrorMsg('Clipboard access is unavailable here — paste directly in the bar.');
        inputRef.current?.focus();
        return;
      }
      const text = await navigator.clipboard.readText();
      const extracted = extractPlayableUrl(text);
      if (!extracted) {
        setErrorMsg('No link found in clipboard.');
        return;
      }
      setUrlInput(extracted);
      onShowStatus?.('Link pasted from clipboard');
      inputRef.current?.focus();
    } catch {
      setErrorMsg('Clipboard permission denied — paste directly in the bar.');
      inputRef.current?.focus();
    }
  };

  const handlePlayUrl = () => {
    const resolved = extractPlayableUrl(urlInput);
    if (!resolved) {
      setErrorMsg('Paste a video link or tap the folder icon to choose a local file.');
      inputRef.current?.focus();
      return;
    }
    revokeObjectUrl();
    setErrorMsg(null);
    setIsLocalFile(false);
    setActiveTitle(deriveVideoTitle(resolved));
    setActiveSrc(resolved);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    revokeObjectUrl();
    const blobUrl = URL.createObjectURL(file);
    objectUrlRef.current = blobUrl;
    setErrorMsg(null);
    setIsLocalFile(true);
    setActiveTitle(file.name);
    setActiveSrc(blobUrl);
    e.target.value = '';
  };

  const handleChangeSource = () => {
    revokeObjectUrl();
    setActiveSrc(null);
    setIsLocalFile(false);
    setErrorMsg(null);
  };

  // Full minimal custom Breeze video player when a source is active
  if (activeSrc) {
    return (
      <>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,audio/*,.mp4,.webm,.mkv,.mov,.m4v,.ogv,.m3u8"
          onChange={handleFileChange}
          className="hidden"
        />
        <BreezeVideoPlayer
          src={activeSrc}
          title={activeTitle}
          subtitle={isLocalFile ? 'Local file' : 'Stream URL'}
          isIncognito={isIncognito}
          gesturesEnabled={gesturesEnabled}
          onChangeSource={handleChangeSource}
          onOpenInBrowser={onOpenInBrowser}
          onClose={onDismiss}
        />
      </>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-[75] flex items-center justify-center p-4 backdrop-blur-sm vish-fade-in ${
        isIncognito ? 'breeze-incognito-scope' : ''
      }`}
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      aria-label="Video player"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,audio/*,.mp4,.webm,.mkv,.mov,.m4v,.ogv,.m3u8"
        onChange={handleFileChange}
        className="hidden"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] rounded-[24px] border overflow-hidden vish-scale-in"
        style={{
          backgroundColor: 'var(--breeze-modal)',
          borderColor: 'var(--breeze-border)',
          boxShadow: 'var(--breeze-modal-shadow)',
          color: 'var(--vish-on-surface)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 px-4 py-3 border-b"
          style={{ borderColor: 'var(--breeze-divider)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--vish-primary-soft)',
                color: 'var(--vish-primary)',
              }}
            >
              <VishIcon type="VIDEO" size={18} />
            </span>
            <div className="text-[14.5px] font-semibold leading-tight truncate">
              Video player
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close video player"
            className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
            style={{ color: 'var(--vish-on-surface-variant)' }}
          >
            <VishIcon type="CLOSE" size={18} />
          </button>
        </div>

        {/* Popup Input View */}
        <div className="p-4 flex flex-col gap-3">
          <div
            className="flex items-center gap-1 h-[46px] pl-1.5 pr-1.5 rounded-full border transition-colors"
            style={{
              backgroundColor: 'var(--breeze-input)',
              borderColor: 'var(--breeze-border)',
            }}
          >
            <button
              type="button"
              onClick={handlePasteClipboard}
              aria-label="Paste link from clipboard"
              title="Extract link from clipboard"
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-90 transition-transform breeze-hover"
              style={{ color: 'var(--vish-primary)' }}
            >
              <VishIcon type="PASTE" size={18} />
            </button>

            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handlePlayUrl();
              }}
              placeholder="Paste video or stream link"
              className="flex-1 min-w-0 bg-transparent outline-none text-[13.5px] px-1"
              style={{ color: 'var(--vish-on-surface)' }}
            />

            {urlInput && (
              <button
                type="button"
                onClick={() => {
                  setUrlInput('');
                  setErrorMsg(null);
                  inputRef.current?.focus();
                }}
                aria-label="Clear link"
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer breeze-hover"
                style={{ color: 'var(--vish-on-surface-variant)' }}
              >
                <VishIcon type="CLOSE" size={15} />
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Choose local video file"
              title="Choose local file"
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-90 transition-transform breeze-hover"
              style={{ color: 'var(--vish-on-surface-variant)' }}
            >
              <VishIcon type="FOLDER_OPEN" size={19} />
            </button>
          </div>

          {errorMsg && (
            <div
              className="text-[12px] px-1 leading-snug"
              style={{ color: 'var(--breeze-danger)' }}
            >
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handlePlayUrl}
            className={`w-full h-[42px] rounded-full text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all ${
              urlInput.trim() ? 'opacity-100' : 'opacity-80'
            }`}
            style={{
              backgroundColor: 'var(--vish-primary)',
              color: 'var(--vish-on-primary)',
            }}
          >
            <VishIcon type="PLAY" size={20} filled />
            <span>Play</span>
          </button>
        </div>
      </div>
    </div>
  );
};
