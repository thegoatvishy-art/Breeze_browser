import React, { useCallback, useEffect, useRef, useState } from 'react';
import { VishIcon } from './VishIcon';

type ZoomMode = 'fit' | 'fill' | 'zoom15';

interface BreezeVideoPlayerProps {
  src: string;
  title?: string;
  subtitle?: string;
  initialTime?: number;
  isIncognito?: boolean;
  gesturesEnabled?: boolean;
  onChangeSource?: () => void;
  onOpenInBrowser?: (url: string) => void;
  onClose: () => void;
}

const ZOOM_CYCLE: ZoomMode[] = ['fit', 'fill', 'zoom15'];

const ZOOM_LABELS: Record<ZoomMode, string> = {
  fit: 'Fit',
  fill: 'Fill',
  zoom15: '1.5×',
};

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = s < 10 ? `0${s}` : `${s}`;
  if (h > 0) {
    const mm = m < 10 ? `0${m}` : `${m}`;
    return `${h}:${mm}:${ss}`;
  }
  return `${m}:${ss}`;
}

function isLikelyWebPageUrl(url: string): boolean {
  if (/^(blob:|data:|file:)/i.test(url)) return false;
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.toLowerCase();
    // Direct media extensions always pass
    if (/\.(mp4|webm|ogg|ogv|mov|m4v|mkv|avi|flv|wmv|m3u8|mpd|mp3|wav|m4a|aac|flac)(\?|$|#)/i.test(path)) {
      return false;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\.|^m\./, '');
    if (
      host === 'youtube.com' ||
      host === 'youtu.be' ||
      host === 'music.youtube.com' ||
      host === 'tiktok.com' ||
      host === 'instagram.com' ||
      host === 'facebook.com' ||
      host === 'fb.watch' ||
      host === 'vimeo.com' ||
      host === 'dailymotion.com' ||
      host === 'x.com' ||
      host === 'twitter.com' ||
      host === 'reddit.com' ||
      host === 'twitch.tv'
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const BreezeVideoPlayer: React.FC<BreezeVideoPlayerProps> = ({
  src,
  title = 'Video',
  subtitle,
  initialTime = 0,
  isIncognito = false,
  gesturesEnabled = true,
  onChangeSource,
  onOpenInBrowser,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const seekBarRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [needsUserTap, setNeedsUserTap] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [brightness, setBrightness] = useState(1);
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit');
  const [pinchScale, setPinchScale] = useState(1);
  const [isPinching, setIsPinching] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [lockButtonVisible, setLockButtonVisible] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [errorText, setErrorText] = useState<string | null>(() =>
    isLikelyWebPageUrl(src)
      ? 'This looks like a webpage link, not a direct video stream.'
      : null
  );
  const [isWebPageLink] = useState(() => isLikelyWebPageUrl(src));

  // Transient HUD indicators
  const [hud, setHud] = useState<
    | { kind: 'volume'; value: number }
    | { kind: 'brightness'; value: number }
    | { kind: 'zoom'; label: string }
    | null
  >(null);
  const [skipFeedback, setSkipFeedback] = useState<{ side: 'left' | 'right'; seconds: number } | null>(null);

  // Refs for timers & gesture tracking
  const hideTimerRef = useRef<number | null>(null);
  const lockTimerRef = useRef<number | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const skipTimerRef = useRef<number | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' | 'center'; streak: number }>({
    time: 0,
    side: 'center',
    streak: 0,
  });

  // Active pointer map for single-finger drag & two-finger pinch
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    mode: 'none' | 'tap' | 'volume' | 'brightness' | 'pinch';
    startX: number;
    startY: number;
    startVal: number;
    initialPinchDist: number;
    initialPinchScale: number;
    moved: boolean;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    startVal: 0,
    initialPinchDist: 1,
    initialPinchScale: 1,
    moved: false,
  });

  const isLockedRef = useRef(isLocked);
  const volumeRef = useRef(volume);
  const brightnessRef = useRef(brightness);
  const pinchScaleRef = useRef(pinchScale);
  const isPlayingRef = useRef(isPlaying);
  const isScrubbingRef = useRef(isScrubbing);
  const gesturesEnabledRef = useRef(gesturesEnabled);

  useEffect(() => {
    isLockedRef.current = isLocked;
  }, [isLocked]);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    brightnessRef.current = brightness;
  }, [brightness]);
  useEffect(() => {
    pinchScaleRef.current = pinchScale;
  }, [pinchScale]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    isScrubbingRef.current = isScrubbing;
  }, [isScrubbing]);
  useEffect(() => {
    gesturesEnabledRef.current = gesturesEnabled;
  }, [gesturesEnabled]);

  const clearTimer = (ref: React.MutableRefObject<number | null>) => {
    if (ref.current !== null) {
      window.clearTimeout(ref.current);
      ref.current = null;
    }
  };

  const scheduleHideControls = useCallback((delay = 3000) => {
    clearTimer(hideTimerRef);
    hideTimerRef.current = window.setTimeout(() => {
      if (isPlayingRef.current && !isScrubbingRef.current) {
        setControlsVisible(false);
      }
    }, delay);
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    scheduleHideControls(3200);
  }, [scheduleHideControls]);

  const flashLockButton = useCallback(() => {
    setLockButtonVisible(true);
    clearTimer(lockTimerRef);
    lockTimerRef.current = window.setTimeout(() => {
      setLockButtonVisible(false);
    }, 2600);
  }, []);

  const flashHud = useCallback(
    (
      next:
        | { kind: 'volume'; value: number }
        | { kind: 'brightness'; value: number }
        | { kind: 'zoom'; label: string },
      delay = 900
    ) => {
      setHud(next);
      clearTimer(hudTimerRef);
      hudTimerRef.current = window.setTimeout(() => setHud(null), delay);
    },
    []
  );

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      clearTimer(hideTimerRef);
      clearTimer(lockTimerRef);
      clearTimer(hudTimerRef);
      clearTimer(skipTimerRef);
      clearTimer(singleTapTimerRef);
    };
  }, []);

  // Load & start playback when src changes
  useEffect(() => {
    if (isWebPageLink) {
      setIsBuffering(false);
      return;
    }
    const video = videoRef.current;
    if (!video) return;

    setErrorText(null);
    setIsBuffering(true);
    setNeedsUserTap(false);
    setCurrentTime(initialTime || 0);
    setDuration(0);
    setBufferedEnd(0);

    video.load();
    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          setIsPlaying(true);
          setNeedsUserTap(false);
          scheduleHideControls(3200);
        })
        .catch(() => {
          // Browser blocked autoplay with sound — show crisp tap-to-play trigger
          setIsPlaying(false);
          setIsBuffering(false);
          setNeedsUserTap(true);
          setControlsVisible(true);
        });
    }
  }, [src, isWebPageLink, initialTime, scheduleHideControls]);

  // Listen to native fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || errorText) return;
    if (video.paused || video.ended) {
      const p = video.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          setIsPlaying(true);
          setNeedsUserTap(false);
          scheduleHideControls(2800);
        }).catch(() => {
          setNeedsUserTap(true);
          setControlsVisible(true);
        });
      }
    } else {
      video.pause();
      setIsPlaying(false);
      clearTimer(hideTimerRef);
      setControlsVisible(true);
    }
  }, [errorText, scheduleHideControls]);

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
      const next = Math.max(0, Math.min(video.duration, video.currentTime + delta));
      video.currentTime = next;
      setCurrentTime(next);
    },
    []
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted || video.volume === 0) {
      const restore = volumeRef.current > 0.05 ? volumeRef.current : 0.7;
      video.muted = false;
      video.volume = restore;
      setIsMuted(false);
      setVolume(restore);
      flashHud({ kind: 'volume', value: restore });
    } else {
      video.muted = true;
      setIsMuted(true);
      flashHud({ kind: 'volume', value: 0 });
    }
    revealControls();
  }, [flashHud, revealControls]);

  const cycleZoom = useCallback(() => {
    setPinchScale(1);
    setZoomMode((prev) => {
      const next = ZOOM_CYCLE[(ZOOM_CYCLE.indexOf(prev) + 1) % ZOOM_CYCLE.length];
      flashHud({ kind: 'zoom', label: ZOOM_LABELS[next] }, 1000);
      return next;
    });
    revealControls();
  }, [flashHud, revealControls]);

  const toggleLock = useCallback(() => {
    setIsLocked((prev) => {
      const next = !prev;
      if (next) {
        clearTimer(hideTimerRef);
        setControlsVisible(false);
        flashLockButton();
      } else {
        clearTimer(lockTimerRef);
        setLockButtonVisible(false);
        revealControls();
      }
      return next;
    });
  }, [flashLockButton, revealControls]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    try {
      if (!document.fullscreenElement && el?.requestFullscreen) {
        await el.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      // Graceful fallback when running inside restricted iframes
      setIsFullscreen((v) => !v);
    }
    revealControls();
  }, [revealControls]);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  }, [onClose]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isLockedRef.current) {
          flashLockButton();
          return;
        }
        handleClose();
        return;
      }
      if (isLockedRef.current) return;
      const key = e.key.toLowerCase();
      if (key === ' ' || key === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (key === 'arrowleft' || key === 'j') {
        e.preventDefault();
        seekBy(-10);
        setSkipFeedback({ side: 'left', seconds: 10 });
        clearTimer(skipTimerRef);
        skipTimerRef.current = window.setTimeout(() => setSkipFeedback(null), 650);
        revealControls();
      } else if (key === 'arrowright' || key === 'l') {
        e.preventDefault();
        seekBy(10);
        setSkipFeedback({ side: 'right', seconds: 10 });
        clearTimer(skipTimerRef);
        skipTimerRef.current = window.setTimeout(() => setSkipFeedback(null), 650);
        revealControls();
      } else if (key === 'arrowup') {
        e.preventDefault();
        const video = videoRef.current;
        if (!video) return;
        const next = Math.min(1, volumeRef.current + 0.08);
        video.volume = next;
        video.muted = false;
        setVolume(next);
        setIsMuted(false);
        flashHud({ kind: 'volume', value: next });
      } else if (key === 'arrowdown') {
        e.preventDefault();
        const video = videoRef.current;
        if (!video) return;
        const next = Math.max(0, volumeRef.current - 0.08);
        video.volume = next;
        video.muted = next === 0;
        setVolume(next);
        setIsMuted(next === 0);
        flashHud({ kind: 'volume', value: next });
      } else if (key === 'm') {
        toggleMute();
      } else if (key === 'f') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flashHud, flashLockButton, handleClose, revealControls, seekBy, toggleFullscreen, toggleMute, togglePlay]);

  // Surface gesture handlers (unified pointer map: single tap, double tap ±10s, vertical volume/brightness, 2-finger pinch zoom)
  const getDistance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  const onSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (errorText) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture failures
    }

    if (isLockedRef.current) {
      gestureRef.current.mode = 'tap';
      gestureRef.current.moved = false;
      return;
    }

    if (pointersRef.current.size === 2 && gesturesEnabledRef.current) {
      const pts = Array.from(pointersRef.current.values());
      clearTimer(singleTapTimerRef);
      setIsPinching(true);
      gestureRef.current = {
        mode: 'pinch',
        startX: e.clientX,
        startY: e.clientY,
        startVal: 0,
        initialPinchDist: Math.max(12, getDistance(pts[0], pts[1])),
        initialPinchScale: pinchScaleRef.current,
        moved: true,
      };
      return;
    }

    if (pointersRef.current.size === 1) {
      gestureRef.current = {
        mode: 'tap',
        startX: e.clientX,
        startY: e.clientY,
        startVal: 0,
        initialPinchDist: 1,
        initialPinchScale: pinchScaleRef.current,
        moved: false,
      };
    }
  };

  const onSurfacePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (isLockedRef.current) return;

    const g = gestureRef.current;
    const rect = e.currentTarget.getBoundingClientRect();

    // Two-finger pinch to zoom
    if (g.mode === 'pinch' && pointersRef.current.size >= 2 && gesturesEnabledRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = getDistance(pts[0], pts[1]);
      const ratio = dist / g.initialPinchDist;
      const next = Math.max(1, Math.min(3, g.initialPinchScale * ratio));
      setPinchScale(next);
      flashHud({ kind: 'zoom', label: `${next.toFixed(1)}×` }, 700);
      return;
    }

    if (!gesturesEnabledRef.current || pointersRef.current.size !== 1) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (g.mode === 'tap' && Math.hypot(dx, dy) > 12) {
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        const relX = (g.startX - rect.left) / Math.max(1, rect.width);
        if (relX < 0.5) {
          g.mode = 'brightness';
          g.startVal = brightnessRef.current;
          g.moved = true;
          clearTimer(singleTapTimerRef);
        } else {
          g.mode = 'volume';
          g.startVal = videoRef.current?.muted ? 0 : volumeRef.current;
          g.moved = true;
          clearTimer(singleTapTimerRef);
        }
      } else {
        g.moved = true;
      }
    }

    const dragSpan = Math.max(160, rect.height * 0.58);
    if (g.mode === 'brightness') {
      const delta = (g.startY - e.clientY) / dragSpan;
      const next = Math.max(0.25, Math.min(1, g.startVal + delta));
      setBrightness(next);
      flashHud({ kind: 'brightness', value: next }, 750);
    } else if (g.mode === 'volume') {
      const delta = (g.startY - e.clientY) / dragSpan;
      const next = Math.max(0, Math.min(1, g.startVal + delta));
      const video = videoRef.current;
      if (video) {
        video.volume = next;
        video.muted = next === 0;
      }
      setVolume(next);
      setIsMuted(next === 0);
      flashHud({ kind: 'volume', value: next }, 750);
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const hadPointer = pointersRef.current.has(e.pointerId);
    pointersRef.current.delete(e.pointerId);
    if (!hadPointer) return;

    const g = gestureRef.current;

    if (g.mode === 'pinch') {
      if (pointersRef.current.size < 2) {
        setIsPinching(false);
        setPinchScale((s) => (s <= 1.04 ? 1 : s));
        g.mode = 'none';
      }
      return;
    }

    if (g.mode === 'volume' || g.mode === 'brightness') {
      g.mode = 'none';
      return;
    }

    if (g.mode === 'tap' && !g.moved) {
      g.mode = 'none';

      // When locked, only briefly show the Unlock button
      if (isLockedRef.current) {
        flashLockButton();
        return;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      const side: 'left' | 'right' | 'center' = relX < 0.36 ? 'left' : relX > 0.64 ? 'right' : 'center';
      const now = Date.now();
      const prev = lastTapRef.current;

      if (side !== 'center' && prev.side === side && now - prev.time < 280) {
        clearTimer(singleTapTimerRef);
        const streak = prev.streak + 1;
        lastTapRef.current = { time: now, side, streak };
        seekBy(side === 'left' ? -10 : 10);
        setSkipFeedback({ side, seconds: streak * 10 });
        clearTimer(skipTimerRef);
        skipTimerRef.current = window.setTimeout(() => {
          setSkipFeedback(null);
          lastTapRef.current.streak = 0;
        }, 700);
        return;
      }

      lastTapRef.current = { time: now, side, streak: 1 };
      clearTimer(singleTapTimerRef);
      singleTapTimerRef.current = window.setTimeout(() => {
        setControlsVisible((v) => {
          const next = !v;
          if (next) {
            scheduleHideControls(3200);
          } else {
            clearTimer(hideTimerRef);
          }
          return next;
        });
      }, 240);
    } else {
      g.mode = 'none';
    }
  };

  // Seekbar pointer scrubbing
  const computeScrubTime = (clientX: number): number => {
    const bar = seekBarRef.current;
    if (!bar || !Number.isFinite(duration) || duration <= 0) return 0;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return pct * duration;
  };

  const onSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isLocked || duration <= 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    clearTimer(hideTimerRef);
    const t = computeScrubTime(e.clientX);
    setIsScrubbing(true);
    setScrubTime(t);
  };

  const onSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    const t = computeScrubTime(e.clientX);
    setScrubTime(t);
  };

  const onSeekPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    const t = computeScrubTime(e.clientX);
    const video = videoRef.current;
    if (video && Number.isFinite(video.duration)) {
      video.currentTime = t;
    }
    setCurrentTime(t);
    setIsScrubbing(false);
    setScrubTime(null);
    scheduleHideControls(3000);
  };

  const effectiveTime = isScrubbing && scrubTime !== null ? scrubTime : currentTime;
  const playedPct = duration > 0 ? Math.min(100, Math.max(0, (effectiveTime / duration) * 100)) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, Math.max(0, (bufferedEnd / duration) * 100)) : 0;

  const baseScale = zoomMode === 'zoom15' ? 1.5 : 1;
  const finalScale = Math.max(1, Math.min(3, baseScale * pinchScale));
  const objectFitClass = zoomMode === 'fill' ? 'object-cover' : 'object-contain';

  const volumeIcon =
    isMuted || volume === 0 ? 'VOLUME_OFF' : volume < 0.5 ? 'VOLUME_DOWN' : 'VOLUME_UP';

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-[90] bg-black text-white select-none overflow-hidden flex items-center justify-center vish-fade-in ${
        isIncognito ? 'breeze-incognito-scope' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Breeze video player"
    >
      {/* Video layer with brightness & zoom transform */}
      {!isWebPageLink && (
        <div
          className="absolute inset-0 flex items-center justify-center overflow-hidden"
          style={{ filter: `brightness(${brightness})` }}
        >
          <video
            ref={videoRef}
            src={src}
            playsInline
            preload="auto"
            className={`w-full h-full ${objectFitClass} ${
              isPinching ? '' : 'transition-transform duration-200 ease-out'
            }`}
            style={{ transform: `scale(${finalScale})` }}
            onLoadStart={() => setIsBuffering(true)}
            onWaiting={() => setIsBuffering(true)}
            onPlaying={() => {
              setIsBuffering(false);
              setIsPlaying(true);
              setNeedsUserTap(false);
            }}
            onPause={() => {
              setIsPlaying(false);
              setControlsVisible(true);
            }}
            onEnded={() => {
              setIsPlaying(false);
              setControlsVisible(true);
              clearTimer(hideTimerRef);
            }}
            onCanPlay={() => setIsBuffering(false)}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setDuration(Number.isFinite(v.duration) ? v.duration : 0);
              v.volume = volume;
              v.muted = isMuted;
              if (initialTime > 0 && Number.isFinite(v.duration) && initialTime < v.duration) {
                v.currentTime = initialTime;
              }
            }}
            onTimeUpdate={(e) => {
              if (!isScrubbingRef.current) {
                setCurrentTime(e.currentTarget.currentTime);
              }
            }}
            onProgress={(e) => {
              const v = e.currentTarget;
              if (v.buffered.length > 0) {
                setBufferedEnd(v.buffered.end(v.buffered.length - 1));
              }
            }}
            onVolumeChange={(e) => {
              setVolume(e.currentTarget.volume);
              setIsMuted(e.currentTarget.muted || e.currentTarget.volume === 0);
            }}
            onError={() => {
              setIsBuffering(false);
              setIsPlaying(false);
              setControlsVisible(true);
              setErrorText(
                'Unable to play this video. The link may be blocked, unsupported, or not a direct stream.'
              );
            }}
          />
        </div>
      )}

      {/* Gesture capture layer (above video, below controls) */}
      <div
        className="absolute inset-0 z-[2] touch-none"
        onPointerDown={onSurfacePointerDown}
        onPointerMove={onSurfacePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
      />

      {/* Double-tap seek ripple badges */}
      {skipFeedback && !isLocked && (
        <div
          className={`pointer-events-none absolute top-0 bottom-0 z-[5] w-[42%] flex items-center justify-center vish-fade-in ${
            skipFeedback.side === 'left' ? 'left-0 rounded-r-full' : 'right-0 rounded-l-full'
          }`}
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.10)' }}
        >
          <div
            className="flex flex-col items-center gap-1 px-4 py-2.5 rounded-2xl backdrop-blur-md"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.52)' }}
          >
            <VishIcon
              type={skipFeedback.side === 'left' ? 'REPLAY_10' : 'FORWARD_10'}
              size={30}
              color="#ffffff"
            />
            <span className="text-[12.5px] font-semibold tabular-nums">
              {skipFeedback.side === 'left' ? `-${skipFeedback.seconds}s` : `+${skipFeedback.seconds}s`}
            </span>
          </div>
        </div>
      )}

      {/* Volume / Brightness / Zoom HUD Pill */}
      {hud && !isLocked && (
        <div className="pointer-events-none absolute inset-0 z-[6] flex items-center justify-center">
          {hud.kind === 'zoom' ? (
            <div
              className="px-4 py-2 rounded-full backdrop-blur-md border border-white/15 text-[13.5px] font-semibold tracking-wide vish-scale-in"
              style={{ backgroundColor: 'rgba(18, 18, 22, 0.72)' }}
            >
              {hud.label}
            </div>
          ) : (
            <div
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-full backdrop-blur-md border border-white/15 vish-scale-in"
              style={{ backgroundColor: 'rgba(18, 18, 22, 0.72)' }}
            >
              <VishIcon
                type={
                  hud.kind === 'brightness'
                    ? 'BRIGHTNESS'
                    : hud.value === 0
                      ? 'VOLUME_OFF'
                      : hud.value < 0.5
                        ? 'VOLUME_DOWN'
                        : 'VOLUME_UP'
                }
                size={20}
                color="#ffffff"
              />
              <div className="w-[104px] h-[4px] rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-75"
                  style={{
                    width: `${Math.round(hud.value * 100)}%`,
                    backgroundColor: 'var(--vish-primary)',
                  }}
                />
              </div>
              <span className="text-[12.5px] font-semibold tabular-nums w-[34px] text-right">
                {Math.round(hud.value * 100)}%
              </span>
            </div>
          )}
        </div>
      )}

      {/* Buffering spinner */}
      {isBuffering && !errorText && !needsUserTap && (
        <div className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center">
          <div className="w-11 h-11 rounded-full border-[3px] border-white/20 border-t-white animate-spin" />
        </div>
      )}

      {/* Error / Non-direct webpage fallback */}
      {errorText && (
        <div className="absolute inset-0 z-[10] flex items-center justify-center p-6 bg-black/85">
          <div
            className="w-full max-w-[340px] rounded-[24px] p-5 border border-white/12 text-center flex flex-col items-center gap-3 backdrop-blur-md"
            style={{ backgroundColor: 'rgba(22, 22, 28, 0.92)' }}
          >
            <div className="w-11 h-11 rounded-full flex items-center justify-center bg-white/10">
              <VishIcon type="VIDEO_OFF" size={22} color="#f87171" />
            </div>
            <div className="text-[14.5px] font-semibold">Cannot play directly</div>
            <div className="text-[12.5px] leading-relaxed text-white/70">{errorText}</div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 w-full">
              {isWebPageLink && onOpenInBrowser && (
                <button
                  type="button"
                  onClick={() => onOpenInBrowser(src)}
                  className="h-9 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                  style={{
                    backgroundColor: 'var(--vish-primary)',
                    color: 'var(--vish-on-primary)',
                  }}
                >
                  <VishIcon type="EXTERNAL" size={15} />
                  Open in browser
                </button>
              )}
              {onChangeSource && (
                <button
                  type="button"
                  onClick={onChangeSource}
                  className="h-9 px-4 rounded-full text-[12.5px] font-semibold bg-white/12 hover:bg-white/20 cursor-pointer transition-colors"
                >
                  Change link
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="h-9 px-4 rounded-full text-[12.5px] font-medium text-white/80 hover:bg-white/10 cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lock mode minimal unlock pill */}
      {isLocked && (
        <div
          className={`absolute left-4 top-1/2 -translate-y-1/2 z-[12] transition-opacity duration-200 ${
            lockButtonVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleLock();
            }}
            aria-label="Unlock screen controls"
            className="h-11 pl-3 pr-4 rounded-full flex items-center gap-2 border border-white/20 backdrop-blur-md text-[12.5px] font-semibold cursor-pointer active:scale-95 transition-transform"
            style={{ backgroundColor: 'rgba(18, 18, 22, 0.78)' }}
          >
            <VishIcon type="UNLOCK" size={19} color="#ffffff" />
            <span>Unlock</span>
          </button>
        </div>
      )}

      {/* Minimal Top Bar */}
      {!isLocked && !errorText && (
        <div
          className={`absolute top-0 inset-x-0 z-[8] px-3 pt-3 pb-10 flex items-center justify-between gap-2 transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            background: 'linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 100%)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close video player"
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 hover:bg-white/15 active:scale-90 transition-all cursor-pointer"
            >
              <VishIcon type="ARROW_LEFT" size={22} color="#ffffff" />
            </button>
            <div className="min-w-0">
              <div className="text-[14.5px] font-semibold leading-tight truncate">{title}</div>
              {subtitle && (
                <div className="text-[11px] text-white/65 leading-tight truncate">{subtitle}</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onChangeSource && (
              <button
                type="button"
                onClick={onChangeSource}
                className="h-8 px-3 rounded-full text-[12px] font-semibold bg-white/12 hover:bg-white/20 active:scale-95 transition-all cursor-pointer"
              >
                Change
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/15 active:scale-90 transition-all cursor-pointer"
            >
              <VishIcon type="CLOSE" size={20} color="#ffffff" />
            </button>
          </div>
        </div>
      )}

      {/* Center Minimal Transport Controls */}
      {!isLocked && !errorText && (controlsVisible || needsUserTap) && (
        <div className="pointer-events-none absolute inset-0 z-[7] flex items-center justify-center gap-8 sm:gap-12">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              seekBy(-10);
              revealControls();
            }}
            aria-label="Rewind 10 seconds"
            className="pointer-events-auto w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/15 active:scale-90 transition-all cursor-pointer backdrop-blur-xs"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.36)' }}
          >
            <VishIcon type="REPLAY_10" size={26} color="#ffffff" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="pointer-events-auto w-16 h-16 rounded-full flex items-center justify-center border border-white/20 active:scale-90 transition-transform cursor-pointer backdrop-blur-md"
            style={{ backgroundColor: 'rgba(18, 18, 22, 0.62)' }}
          >
            <VishIcon
              type={isPlaying ? 'PAUSE' : 'PLAY'}
              size={34}
              filled
              color="#ffffff"
            />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              seekBy(10);
              revealControls();
            }}
            aria-label="Forward 10 seconds"
            className="pointer-events-auto w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/15 active:scale-90 transition-all cursor-pointer backdrop-blur-xs"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.36)' }}
          >
            <VishIcon type="FORWARD_10" size={26} color="#ffffff" />
          </button>
        </div>
      )}

      {/* Minimal Bottom Bar: Seekbar + Lock / Mute / Zoom / Fullscreen */}
      {!isLocked && !errorText && (
        <div
          className={`absolute bottom-0 inset-x-0 z-[8] px-4 pt-10 pb-4 flex flex-col gap-1.5 transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            background: 'linear-gradient(0deg, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0) 100%)',
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Seekbar */}
          <div className="flex items-center gap-3">
            <span className="text-[11.5px] font-medium tabular-nums text-white/90 min-w-[36px]">
              {formatTime(effectiveTime)}
            </span>

            <div
              ref={seekBarRef}
              role="slider"
              aria-label="Video progress"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(effectiveTime)}
              onPointerDown={onSeekPointerDown}
              onPointerMove={onSeekPointerMove}
              onPointerUp={onSeekPointerUp}
              onPointerCancel={onSeekPointerUp}
              className="relative flex-1 h-8 flex items-center cursor-pointer touch-none"
            >
              {/* Scrub preview pill */}
              {isScrubbing && scrubTime !== null && (
                <div
                  className="pointer-events-none absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
                  style={{
                    left: `${playedPct}%`,
                    backgroundColor: 'rgba(18, 18, 22, 0.88)',
                  }}
                >
                  {formatTime(scrubTime)}
                </div>
              )}

              {/* Track */}
              <div className="relative w-full h-[4px] rounded-full bg-white/25 overflow-hidden">
                {/* Buffered */}
                <div
                  className="absolute inset-y-0 left-0 bg-white/35 rounded-full"
                  style={{ width: `${bufferedPct}%` }}
                />
                {/* Played */}
                <div
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{
                    width: `${playedPct}%`,
                    backgroundColor: 'var(--vish-primary)',
                  }}
                />
              </div>

              {/* Thumb */}
              <div
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white shadow transition-transform ${
                  isScrubbing ? 'w-4 h-4 scale-110' : 'w-3 h-3'
                }`}
                style={{ left: `${playedPct}%` }}
              />
            </div>

            <span className="text-[11.5px] font-medium tabular-nums text-white/70 min-w-[36px] text-right">
              {duration > 0 ? formatTime(duration) : '--:--'}
            </span>
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-between pt-0.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleLock}
                aria-label="Lock screen"
                title="Lock screen"
                className="h-9 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium text-white/90 hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
              >
                <VishIcon type="LOCK" size={18} color="#ffffff" />
                <span className="hidden sm:inline">Lock</span>
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                title={isMuted ? 'Unmute' : 'Mute'}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-white/15 active:scale-90 transition-all cursor-pointer"
              >
                <VishIcon type={volumeIcon} size={19} color="#ffffff" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={cycleZoom}
                aria-label="Change zoom mode"
                title="Cycle zoom mode"
                className="h-9 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium text-white/90 hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
              >
                <VishIcon type="ASPECT_FIT" size={18} color="#ffffff" />
                <span className="tabular-nums">
                  {pinchScale > 1.05 ? `${finalScale.toFixed(1)}×` : ZOOM_LABELS[zoomMode]}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-white/15 active:scale-90 transition-all cursor-pointer"
              >
                <VishIcon
                  type={isFullscreen ? 'FULLSCREEN_EXIT' : 'FULLSCREEN'}
                  size={21}
                  color="#ffffff"
                />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
