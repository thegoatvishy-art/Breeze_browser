import React, { useEffect, useId, useRef, useState } from 'react';
import { HistoryEntry } from '../state/extraDataModels';
import {
  BreezeShortcutId,
  BreezeTileLayout,
  getSearchEngineMeta,
  HomepageCustomizationState,
  SearchEngineOption,
  SpeedDialItem,
} from '../state/settingsModels';
import { SearchEngineIcon, VishIcon } from './VishIcon';

export const BreezeAppIcon: React.FC<{
  size?: number;
  incognito?: boolean;
  glow?: boolean;
  className?: string;
}> = ({ size = 78, incognito = false, glow = true, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const g1Id = `breeze_g1_${uid}`;
  const g2Id = `breeze_g2_${uid}`;
  const shadowId = `breeze_shadow_${uid}`;

  const stops1 = incognito
    ? ['#f472b6', '#a855f7', '#06b6d4']
    : ['#fde68a', '#f59e0b', '#06b6d4'];
  const stops2 = incognito
    ? ['#6366f1', '#22d3ee', '#f472b6']
    : ['#0ea5e9', '#67e8f9', '#fde68a'];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      fill="none"
      className={className}
      style={{
        filter:
          glow && incognito
            ? 'drop-shadow(0 4px 14px rgba(168, 85, 247, 0.38))'
            : undefined,
        transition: 'transform 0.25s ease, filter 0.25s ease',
      }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={g1Id} x1="16" y1="34" x2="104" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stops1[0]} />
          <stop offset="45%" stopColor={stops1[1]} />
          <stop offset="100%" stopColor={stops1[2]} />
        </linearGradient>
        <linearGradient id={g2Id} x1="16" y1="86" x2="104" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stops2[0]} />
          <stop offset="50%" stopColor={stops2[1]} />
          <stop offset="100%" stopColor={stops2[2]} />
        </linearGradient>
        {glow && (
          <filter id={shadowId} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="4"
              stdDeviation="4.5"
              floodColor={incognito ? '#A855F7' : '#0EA5E9'}
              floodOpacity="0.34"
            />
          </filter>
        )}
      </defs>
      <g filter={glow ? `url(#${shadowId})` : undefined}>
        <path
          d="M36 40C23 40 14 49 14 60C14 71 23 80 36 80C50 80 57 62 60 60C63 58 70 40 84 40C97 40 106 49 106 60C106 71 97 80 84 80C72 80 65 70 61 63"
          stroke={`url(#${g1Id})`}
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        <path
          d="M16 68C20 76 28 80 36 80C50 80 57 62 60 60C63 58 70 40 84 40C92 40 99 44 103 51"
          stroke={`url(#${g2Id})`}
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        <path
          d="M21 67C25 73 30 76 37 76C49 76 55 62 60 57C65 50 72 44 84 44C90 44 95 46 99 51"
          stroke="#FFFFFF"
          strokeOpacity="0.6"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
};

interface HomepageCanvasProps {
  customization: HomepageCustomizationState;
  speedDial?: SpeedDialItem[];
  recentHistory?: HistoryEntry[];
  isIncognito: boolean;
  darkTheme?: boolean;
  searchEngine?: SearchEngineOption;
  bgImage?: string;
  onSearchClick: () => void;
  onSubmitQuery?: (query: string) => void;
  onTileClick?: (tile: SpeedDialItem) => void;
  onOpenHistoryUrl?: (url: string, title: string) => void;
  onCycleSearchEngine?: () => void;
  onToggleTheme?: () => void;
  onOpenDownloads?: () => void;
  onOpenHistory?: () => void;
  onOpenSettings?: () => void;
  onOpenBookmarks?: () => void;
  onOpenVideoPlayer?: () => void;
  onToggleIncognito?: () => void;
  onAddFavorite?: (title: string, url: string) => void;
  onUpdateFavorite?: (id: string, title: string, url: string) => void;
  onDeleteFavorite?: (id: string) => void;
  compact?: boolean;
}

function resolveSurfaceTheme(preset: string, darkTheme: boolean): {
  bg: string;
  isLight: boolean;
} {
  switch (preset) {
    case 'pure_white':
      return { bg: '#ffffff', isLight: true };
    case 'amoled':
      return { bg: '#000000', isLight: false };
    case 'midnight_slate':
      return { bg: 'linear-gradient(180deg, #090d16 0%, #111827 100%)', isLight: false };
    case 'oceanic':
      return { bg: 'linear-gradient(180deg, #041c2c 0%, #0b2d42 100%)', isLight: false };
    case 'deep_indigo':
      return { bg: 'linear-gradient(180deg, #130f2b 0%, #1e1b4b 100%)', isLight: false };
    case 'warm_amber':
      return { bg: 'linear-gradient(180deg, #17100b 0%, #26180f 100%)', isLight: false };
    case 'amoled_auto':
    case 'default':
    default:
      return darkTheme ? { bg: '#000000', isLight: false } : { bg: '#ffffff', isLight: true };
  }
}

const PULL_TRIGGER_THRESHOLD = 52;

const ShortcutIconSvg: React.FC<{ id: BreezeShortcutId; size: number }> = ({ id, size }) => {
  switch (id) {
    case 'downloads':
      return <VishIcon type="DOWNLOADS" size={size} />;
    case 'history':
      return <VishIcon type="HISTORY" size={size} />;
    case 'settings':
      return <VishIcon type="SETTINGS" size={size} />;
    case 'bookmarks':
      return <VishIcon type="BOOKMARKS" size={size} />;
    case 'video_player':
      return <VishIcon type="VIDEO" size={size} />;
    case 'incognito':
      return <VishIcon type="INCOGNITO" size={size} />;
  }
};

function getTileContainerStyle(
  layout: BreezeTileLayout,
  light: boolean,
  isIncognito: boolean,
  accentSeed: string,
  activeAccent = false
): {
  style: React.CSSProperties;
  iconColor?: string;
} {
  const paletteDark = [
    { bg: 'rgba(56, 189, 248, 0.16)', border: 'rgba(56, 189, 248, 0.28)', fg: '#7dd3fc' },
    { bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(245, 158, 11, 0.28)', fg: '#fcd34d' },
    { bg: 'rgba(167, 139, 250, 0.16)', border: 'rgba(167, 139, 250, 0.28)', fg: '#c4b5fd' },
    { bg: 'rgba(52, 211, 153, 0.16)', border: 'rgba(52, 211, 153, 0.28)', fg: '#6ee7b7' },
    { bg: 'rgba(244, 114, 182, 0.16)', border: 'rgba(244, 114, 182, 0.28)', fg: '#f9a8d4' },
  ];
  const paletteLight = [
    { bg: 'rgba(2, 132, 199, 0.11)', border: 'rgba(2, 132, 199, 0.22)', fg: '#0369a1' },
    { bg: 'rgba(217, 119, 6, 0.11)', border: 'rgba(217, 119, 6, 0.22)', fg: '#b45309' },
    { bg: 'rgba(124, 58, 237, 0.11)', border: 'rgba(124, 58, 237, 0.22)', fg: '#6d28d9' },
    { bg: 'rgba(5, 150, 105, 0.11)', border: 'rgba(5, 150, 105, 0.22)', fg: '#047857' },
    { bg: 'rgba(219, 39, 119, 0.11)', border: 'rgba(219, 39, 119, 0.22)', fg: '#be185d' },
  ];
  let hash = 0;
  for (let i = 0; i < accentSeed.length; i++) {
    hash = (hash * 31 + accentSeed.charCodeAt(i)) >>> 0;
  }
  const dyn = (light ? paletteLight : paletteDark)[hash % paletteDark.length];

  if (layout === 'flat') {
    return {
      style: {
        borderRadius: '12px',
        backgroundColor: activeAccent ? 'rgba(168, 85, 247, 0.14)' : 'transparent',
      },
      iconColor: activeAccent ? (light ? '#7c3aed' : '#c084fc') : undefined,
    };
  }

  if (layout === 'round') {
    return {
      style: {
        borderRadius: '9999px',
        backgroundColor: activeAccent
          ? 'rgba(168, 85, 247, 0.18)'
          : light
            ? 'rgba(0, 0, 0, 0.05)'
            : 'rgba(255, 255, 255, 0.07)',
        border: `1px solid ${
          activeAccent
            ? 'rgba(192, 132, 252, 0.45)'
            : light
              ? 'rgba(0, 0, 0, 0.09)'
              : 'rgba(255, 255, 255, 0.12)'
        }`,
      },
      iconColor: activeAccent ? (light ? '#7c3aed' : '#c084fc') : undefined,
    };
  }

  if (layout === 'material_dynamic') {
    const incogTint = isIncognito
      ? {
          bg: 'rgba(168, 85, 247, 0.19)',
          border: 'rgba(192, 132, 252, 0.34)',
          fg: '#d8b4fe',
        }
      : dyn;
    return {
      style: {
        borderRadius: '30% 70% 62% 38% / 44% 38% 62% 56%',
        backgroundColor: incogTint.bg,
        border: `1px solid ${incogTint.border}`,
        boxShadow: light
          ? '0 2px 8px rgba(15, 23, 42, 0.06)'
          : '0 4px 14px rgba(0, 0, 0, 0.28)',
      },
      iconColor: incogTint.fg,
    };
  }

  if (layout === 'pill') {
    return {
      style: {
        borderRadius: '9999px',
        backgroundColor: activeAccent
          ? 'rgba(168, 85, 247, 0.2)'
          : light
            ? 'rgba(0, 0, 0, 0.05)'
            : 'rgba(255, 255, 255, 0.075)',
        border: `1px solid ${
          activeAccent
            ? 'rgba(192, 132, 252, 0.45)'
            : light
              ? 'rgba(0, 0, 0, 0.1)'
              : 'rgba(255, 255, 255, 0.14)'
        }`,
      },
      iconColor: activeAccent ? (light ? '#7c3aed' : '#c084fc') : undefined,
    };
  }

  // squircle
  return {
    style: {
      borderRadius: '15px',
      backgroundColor: activeAccent
        ? 'rgba(168, 85, 247, 0.18)'
        : light
          ? 'rgba(0, 0, 0, 0.045)'
          : 'rgba(255, 255, 255, 0.065)',
      border: `1px solid ${
        activeAccent
          ? 'rgba(192, 132, 252, 0.4)'
          : light
            ? 'rgba(0, 0, 0, 0.1)'
            : 'rgba(255, 255, 255, 0.13)'
      }`,
    },
    iconColor: activeAccent ? (light ? '#7c3aed' : '#c084fc') : undefined,
  };
};

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function getHostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export const HomepageCanvas: React.FC<HomepageCanvasProps> = ({
  customization,
  speedDial = [],
  recentHistory = [],
  isIncognito,
  darkTheme = true,
  searchEngine = SearchEngineOption.GOOGLE,
  bgImage,
  onSearchClick,
  onSubmitQuery,
  onTileClick,
  onOpenHistoryUrl,
  onCycleSearchEngine,
  onToggleTheme,
  onOpenDownloads,
  onOpenHistory,
  onOpenSettings,
  onOpenBookmarks,
  onOpenVideoPlayer,
  onToggleIncognito,
  onAddFavorite,
  onUpdateFavorite,
  onDeleteFavorite,
  compact = false,
}) => {
  const hasWallpaper = !isIncognito && Boolean(bgImage);
  const surface = resolveSurfaceTheme(customization.backgroundPreset, darkTheme);
  const light = !isIncognito && surface.isLight;

  const fgColor = isIncognito ? '#f6f1ff' : light ? '#18181b' : '#f8fafc';
  const mutedColor = isIncognito
    ? 'rgba(216, 196, 245, 0.72)'
    : light
      ? 'rgba(24, 24, 27, 0.54)'
      : 'rgba(248, 250, 252, 0.56)';
  const shortcutColor = isIncognito
    ? 'rgba(237, 224, 255, 0.86)'
    : light
      ? 'rgba(24, 24, 27, 0.72)'
      : 'rgba(248, 250, 252, 0.74)';
  const hairlineColor = isIncognito
    ? 'rgba(192, 132, 252, 0.18)'
    : light
      ? 'rgba(0, 0, 0, 0.08)'
      : 'rgba(255, 255, 255, 0.1)';
  const subtleCardBg = isIncognito
    ? 'rgba(28, 16, 46, 0.76)'
    : light
      ? 'rgba(0, 0, 0, 0.03)'
      : 'rgba(255, 255, 255, 0.04)';
  const fillAlpha = Math.max(0, Math.min(100, customization.searchOpacityPct)) / 100;
  const borderAlpha = Math.max(0, Math.min(100, customization.searchBorderOpacityPct)) / 100;
  const searchRadiusPx =
    customization.searchCornerRadiusPct >= 90
      ? 9999
      : customization.searchCornerRadiusPct >= 40
        ? 16
        : customization.searchCornerRadiusPct > 0
          ? 8
          : 0;

  const [queryText, setQueryText] = useState('');
  const [inputFocused, setInputFocused] = useState(false);

  // Favorite shortcut popups (Add/Edit + long-press Actions, matching compact size)
  const [favMenuTile, setFavMenuTile] = useState<SpeedDialItem | null>(null);
  const [favEditorOpen, setFavEditorOpen] = useState(false);
  const [editingFavId, setEditingFavId] = useState<string | null>(null);
  const [favNameInput, setFavNameInput] = useState('');
  const [favUrlInput, setFavUrlInput] = useState('');
  const [favError, setFavError] = useState<string | null>(null);
  const favHoldTimerRef = useRef<number | null>(null);
  const favStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const favSuppressClickRef = useRef(false);

  const clearFavHold = () => {
    if (favHoldTimerRef.current !== null) {
      window.clearTimeout(favHoldTimerRef.current);
      favHoldTimerRef.current = null;
    }
    favStartPosRef.current = null;
  };

  useEffect(() => clearFavHold, []);

  const openAddFavoriteModal = () => {
    if (compact) return;
    setEditingFavId(null);
    setFavNameInput('');
    setFavUrlInput('');
    setFavError(null);
    setFavMenuTile(null);
    setFavEditorOpen(true);
  };

  const openEditFavoriteModal = (tile: SpeedDialItem) => {
    if (compact) return;
    setEditingFavId(tile.id);
    setFavNameInput(tile.title);
    setFavUrlInput(tile.url);
    setFavError(null);
    setFavMenuTile(null);
    setFavEditorOpen(true);
  };

  const handleSaveFavorite = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const rawUrl = favUrlInput.trim();
    if (!rawUrl) {
      setFavError('Please enter a website link.');
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let fallbackHost = normalizedUrl;
    try {
      const parsed = new URL(normalizedUrl);
      if (!parsed.hostname || !parsed.hostname.includes('.')) {
        setFavError('Please enter a valid URL (e.g. github.com).');
        return;
      }
      fallbackHost = parsed.hostname.replace(/^www\./i, '');
    } catch {
      setFavError('Please enter a valid URL (e.g. github.com).');
      return;
    }
    const finalName = (favNameInput.trim() || fallbackHost).slice(0, 28);
    if (editingFavId) {
      onUpdateFavorite?.(editingFavId, finalName, normalizedUrl);
    } else {
      onAddFavorite?.(finalName, normalizedUrl);
    }
    setFavEditorOpen(false);
    setEditingFavId(null);
    setFavError(null);
  };

  const makeFavPointerHandlers = (tile: SpeedDialItem) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (compact || !onUpdateFavorite) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      favSuppressClickRef.current = false;
      favStartPosRef.current = { x: e.clientX, y: e.clientY };
      favHoldTimerRef.current = window.setTimeout(() => {
        favSuppressClickRef.current = true;
        favHoldTimerRef.current = null;
        favStartPosRef.current = null;
        try {
          navigator.vibrate?.(16);
        } catch {
          // ignore
        }
        setFavEditorOpen(false);
        setFavMenuTile(tile);
      }, 420);
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!favStartPosRef.current) return;
      if (Math.hypot(e.clientX - favStartPosRef.current.x, e.clientY - favStartPosRef.current.y) > 10) {
        clearFavHold();
      }
    },
    onPointerUp: () => {
      clearFavHold();
    },
    onPointerCancel: () => {
      clearFavHold();
    },
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (compact || !onUpdateFavorite) return;
      e.preventDefault();
      e.stopPropagation();
    },
    onClick: () => {
      if (favSuppressClickRef.current) {
        favSuppressClickRef.current = false;
        return;
      }
      onTileClick?.(tile);
    },
  });

  const showDateTime = customization.showDateTime !== false;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!showDateTime) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, [showDateTime]);

  const formattedTime = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const formattedDate = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const showTopBar = showDateTime || customization.showTopBarControls || isIncognito;

  const engineMeta = getSearchEngineMeta(searchEngine);

  // Pull-down-to-search gesture state
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<{ x: number; y: number; active: boolean } | null>(null);
  const pullYRef = useRef(0);
  const buzzedRef = useRef(false);
  const suppressTapRef = useRef(false);
  const onSearchClickRef = useRef(onSearchClick);
  onSearchClickRef.current = onSearchClick;

  const [pullY, setPullY] = useState(0);
  const [isPulling, setIsPulling] = useState(false);

  const updatePull = (nextPull: number) => {
    pullYRef.current = nextPull;
    setPullY(nextPull);
    if (nextPull >= PULL_TRIGGER_THRESHOLD && !buzzedRef.current) {
      buzzedRef.current = true;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(10);
        } catch {
          // Ignore
        }
      }
    } else if (nextPull < PULL_TRIGGER_THRESHOLD - 6) {
      buzzedRef.current = false;
    }
  };

  const endPull = () => {
    const finalPull = pullYRef.current;
    startRef.current = null;
    buzzedRef.current = false;
    setIsPulling(false);
    pullYRef.current = 0;
    setPullY(0);
    if (finalPull >= PULL_TRIGGER_THRESHOLD) {
      onSearchClickRef.current();
    }
    if (suppressTapRef.current) {
      window.setTimeout(() => {
        suppressTapRef.current = false;
      }, 60);
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el || compact) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || el.scrollTop > 2) return;
      const t = e.touches[0];
      suppressTapRef.current = false;
      buzzedRef.current = false;
      startRef.current = { x: t.clientX, y: t.clientY, active: false };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!startRef.current || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startRef.current.x;
      const dy = t.clientY - startRef.current.y;
      if (!startRef.current.active) {
        if (el.scrollTop <= 2 && dy > 8 && dy > Math.abs(dx) * 1.15) {
          startRef.current.active = true;
          suppressTapRef.current = true;
          setIsPulling(true);
        } else if (dy < -8 || Math.abs(dx) > 14) {
          startRef.current = null;
          return;
        }
      }
      if (startRef.current?.active) {
        if (e.cancelable) e.preventDefault();
        const damped = Math.max(0, Math.min(104, dy * 0.52));
        updatePull(damped);
      }
    };

    const onTouchEnd = () => {
      if (startRef.current?.active || pullYRef.current > 0) {
        endPull();
      } else {
        startRef.current = null;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [compact]);

  const progress = Math.min(1, pullY / PULL_TRIGGER_THRESHOLD);
  const readyToTrigger = pullY >= PULL_TRIGGER_THRESHOLD;

  const visibleShortcuts =
    Array.isArray(customization.visibleShortcuts) && customization.visibleShortcuts.length > 0
      ? customization.visibleShortcuts
      : (['downloads', 'history', 'settings', 'bookmarks', 'incognito'] as BreezeShortcutId[]);

  const allShortcutMeta: Array<{
    id: BreezeShortcutId;
    label: string;
    onClick: () => void;
  }> = [
    { id: 'downloads', label: 'Downloads', onClick: () => onOpenDownloads?.() },
    { id: 'history', label: 'History', onClick: () => onOpenHistory?.() },
    { id: 'settings', label: 'Settings', onClick: () => onOpenSettings?.() },
    { id: 'bookmarks', label: 'Bookmarks', onClick: () => onOpenBookmarks?.() },
    { id: 'video_player', label: 'Video', onClick: () => onOpenVideoPlayer?.() },
    { id: 'incognito', label: 'Incognito', onClick: () => onToggleIncognito?.() },
  ];
  const shortcutMeta = allShortcutMeta.filter((item) => visibleShortcuts.includes(item.id));

  const shortcutLayout: BreezeTileLayout = customization.shortcutLayout ?? 'round';
  const favoritesLayout: 'round' | 'material_dynamic' | 'squircle' | 'pill' =
    customization.favoritesLayout ?? 'squircle';
  const showFavorites = customization.showFavorites !== false && !isIncognito;
  const showRecentActivity = customization.showRecentActivity !== false && !isIncognito;

  const displayedRecent = (
    recentHistory.length > 0
      ? recentHistory.slice(0, compact ? 2 : 4)
      : compact
        ? [
            {
              id: 'preview_1',
              title: 'MDN Web Docs',
              url: 'https://developer.mozilla.org',
              timestampMs: Date.now() - 5 * 60 * 1000,
            },
            {
              id: 'preview_2',
              title: 'Wikipedia',
              url: 'https://en.wikipedia.org',
              timestampMs: Date.now() - 28 * 60 * 1000,
            },
          ]
        : []
  );

  const rawLogoSize = Math.max(48, Math.min(120, customization.logoHeightPx || 78));
  const iconSize = compact ? Math.round(rawLogoSize * 0.72) : rawLogoSize;
  const rawShortcutIconSize = Math.max(16, Math.min(28, customization.shortcutSizePx || 21));
  const shortcutIconSize = compact ? Math.round(rawShortcutIconSize * 0.85) : rawShortcutIconSize;

  const wordmarkGradient = isIncognito
    ? 'linear-gradient(90deg, #f472b6 0%, #a855f7 48%, #22d3ee 100%)'
    : light
      ? 'linear-gradient(90deg, #d97706 0%, #f59e0b 45%, #0284c7 100%)'
      : 'linear-gradient(90deg, #fde68a 0%, #f59e0b 45%, #06b6d4 100%)';

  const pillBorderColor = inputFocused
    ? isIncognito
      ? 'rgba(192, 132, 252, 0.6)'
      : light
        ? 'rgba(2, 132, 199, 0.45)'
        : 'rgba(56, 189, 248, 0.55)'
    : light
      ? `rgba(0, 0, 0, ${borderAlpha})`
      : `rgba(255, 255, 255, ${borderAlpha})`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryText.trim();
    if (!trimmed) {
      onSearchClick();
      return;
    }
    if (onSubmitQuery) {
      onSubmitQuery(trimmed);
      setQueryText('');
    } else {
      onSearchClick();
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex flex-col ${
        isIncognito ? 'breeze-incognito-scope' : ''
      }`}
      style={{
        backgroundColor: isIncognito
          ? '#130b20'
          : surface.bg.startsWith('linear-gradient')
            ? '#090d16'
            : surface.bg,
        backgroundImage: isIncognito
          ? 'radial-gradient(ellipse 92% 58% at 50% 0%, rgba(168, 85, 247, 0.28) 0%, rgba(99, 102, 241, 0.12) 42%, rgba(244, 114, 182, 0.05) 68%, #130b20 100%)'
          : !isIncognito && surface.bg.startsWith('linear-gradient')
            ? surface.bg
            : 'none',
        color: fgColor,
        transition: 'background-color 250ms ease, color 250ms ease',
      }}
    >
      {hasWallpaper && (
        <>
          <img
            src={bgImage}
            alt=""
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: light ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.48)',
            }}
          />
        </>
      )}

      <div
        ref={containerRef}
        onPointerDown={(e) => {
          if (compact || e.pointerType === 'touch') return;
          const el = containerRef.current;
          if (!el || el.scrollTop > 2) return;
          suppressTapRef.current = false;
          buzzedRef.current = false;
          startRef.current = { x: e.clientX, y: e.clientY, active: false };
        }}
        onPointerMove={(e) => {
          if (compact || e.pointerType === 'touch' || !startRef.current) return;
          const dx = e.clientX - startRef.current.x;
          const dy = e.clientY - startRef.current.y;
          if (!startRef.current.active) {
            if (dy > 8 && dy > Math.abs(dx) * 1.15) {
              startRef.current.active = true;
              suppressTapRef.current = true;
              setIsPulling(true);
            } else if (dy < -8 || Math.abs(dx) > 14) {
              startRef.current = null;
              return;
            }
          }
          if (startRef.current?.active) {
            updatePull(Math.max(0, Math.min(104, dy * 0.52)));
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'touch') return;
          if (startRef.current?.active || pullYRef.current > 0) endPull();
          else startRef.current = null;
        }}
        onPointerCancel={(e) => {
          if (e.pointerType === 'touch') return;
          if (startRef.current?.active || pullYRef.current > 0) endPull();
          else startRef.current = null;
        }}
        onClickCapture={(e) => {
          if (suppressTapRef.current) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        className="relative z-10 w-full h-full overflow-y-auto overscroll-y-contain vish-scroll flex flex-col items-center px-[18px]"
      >

      {/* Elastic Swipe-Down-to-Search Reveal Pill */}
      {!compact && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-14 left-1/2 z-30 flex items-center gap-2 px-3.5 py-2 rounded-full shadow-lg border"
          style={{
            backgroundColor: readyToTrigger ? 'var(--vish-primary)' : 'var(--vish-surface)',
            borderColor: readyToTrigger ? 'transparent' : 'var(--vish-outline)',
            color: readyToTrigger ? '#10131C' : 'var(--vish-on-surface)',
            opacity: pullY > 4 ? Math.min(1, pullY / 28) : 0,
            transform: `translate3d(-50%, ${Math.round(-18 + Math.min(40, pullY * 0.62))}px, 0) scale(${(
              0.74 +
              progress * (readyToTrigger ? 0.34 : 0.26)
            ).toFixed(3)})`,
            transition: isPulling
              ? 'background-color 140ms ease, color 140ms ease, opacity 80ms linear'
              : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
          }}
        >
          <VishIcon
            type="SEARCH"
            size={15}
            color={readyToTrigger ? '#10131C' : 'var(--vish-primary)'}
          />
          <span className="text-[12px] font-medium whitespace-nowrap">
            {readyToTrigger ? 'Release to search' : 'Swipe down to search'}
          </span>
        </div>
      )}

      {/* Top Bar: Left Date & Time + Incognito Indicator & Minimal Theme Toggle */}
      {showTopBar && (
        <div
          className={`${
            compact ? 'pt-2.5 pb-1' : 'pt-4 pb-2'
          } relative z-20 w-full flex items-start justify-between gap-3 pointer-events-none shrink-0`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {showDateTime && (
              <div
                className="pointer-events-auto flex flex-col leading-none select-none"
                style={{ textShadow: hasWallpaper ? '0 1px 10px rgba(0,0,0,0.45)' : undefined }}
                aria-label={`${formattedTime}, ${formattedDate}`}
              >
                <span
                  className={`${
                    compact ? 'text-[17px]' : 'text-[22px]'
                  } font-semibold tracking-[-0.025em] tabular-nums`}
                  style={{ color: hasWallpaper ? '#ffffff' : fgColor }}
                >
                  {formattedTime}
                </span>
                <span
                  className={`${
                    compact ? 'text-[10.5px] mt-0.5' : 'text-[11.5px] mt-1'
                  } font-medium tracking-[0.01em] whitespace-nowrap`}
                  style={{ color: hasWallpaper ? 'rgba(255,255,255,0.78)' : mutedColor }}
                >
                  {formattedDate}
                </span>
              </div>
            )}

            {isIncognito && (
              <div
                className="pointer-events-auto inline-flex items-center gap-1.5 h-[28px] px-[10px] rounded-full border text-[11px] font-medium tracking-[0.02em] transition-all duration-200 shrink-0"
                style={{
                  borderColor: 'rgba(192, 132, 252, 0.35)',
                  backgroundColor: 'rgba(168, 85, 247, 0.12)',
                  color: light ? '#7c3aed' : '#c084fc',
                }}
                aria-live="polite"
              >
                <VishIcon type="INCOGNITO" size={14} />
                <span>Incognito</span>
              </div>
            )}
          </div>

          {customization.showTopBarControls && (
            <button
              type="button"
              onClick={() => onToggleTheme?.()}
              aria-label="Toggle theme"
              title="Toggle theme"
              className="pointer-events-auto w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 active:scale-90 shrink-0"
              style={{ color: hasWallpaper ? 'rgba(255,255,255,0.85)' : mutedColor }}
            >
              <VishIcon type={light ? 'NIGHT' : 'DAY'} size={20} />
            </button>
          )}
        </div>
      )}

      {/* Main Centered Stage */}
      <div
        className={`relative z-10 w-full ${
          compact ? 'max-w-[430px] py-2' : 'breeze-home-stage max-w-[430px] sm:max-w-[620px] lg:max-w-[820px] pt-4 pb-10'
        } flex-1 flex flex-col items-center justify-center`}
        style={{
          transform: `translate3d(0, ${Math.round(pullY * 0.48)}px, 0)`,
          transition: isPulling ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: isPulling ? 'transform' : undefined,
        }}
      >
        {/* Brand Icon + Wordmark */}
        {(customization.logoVisible || customization.showWordmark) && (
          <div
            className={`flex flex-col items-center justify-center gap-2 select-none ${
              compact ? 'mb-4' : 'mb-6'
            }`}
            aria-label="Breeze"
          >
            {customization.logoVisible && (
              <BreezeAppIcon size={iconSize} incognito={isIncognito} glow />
            )}
            {customization.showWordmark && (
              customization.wordmarkStyle === 'monochrome' ? (
                <h1
                  className="font-semibold uppercase"
                  style={{
                    fontSize: compact ? '1.12rem' : '1.45rem',
                    letterSpacing: '0.22em',
                    paddingLeft: '0.22em',
                    color: fgColor,
                    transition: 'color 0.3s ease',
                  }}
                >
                  Breeze
                </h1>
              ) : (
                <h1 className="sr-only">Breeze</h1>
              )
            )}
            {customization.showWordmark && customization.wordmarkStyle !== 'monochrome' && (
              <svg
                viewBox="0 0 180 34"
                className={`${compact ? 'w-[126px]' : 'w-[164px]'} h-auto block`}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={isIncognito ? 'breezeHomeGradInc' : light ? 'breezeHomeGradLight' : 'breezeHomeGradDark'} x1="0%" y1="0%" x2="100%" y2="0%">
                    {isIncognito ? (
                      <>
                        <stop offset="0%" stopColor="#f472b6" />
                        <stop offset="48%" stopColor="#a855f7" />
                        <stop offset="100%" stopColor="#22d3ee" />
                      </>
                    ) : light ? (
                      <>
                        <stop offset="0%" stopColor="#d97706" />
                        <stop offset="45%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#0284c7" />
                      </>
                    ) : (
                      <>
                        <stop offset="0%" stopColor="#fde68a" />
                        <stop offset="45%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#06b6d4" />
                      </>
                    )}
                  </linearGradient>
                </defs>
                <text
                  x="90"
                  y="24"
                  textAnchor="middle"
                  fill={`url(#${isIncognito ? 'breezeHomeGradInc' : light ? 'breezeHomeGradLight' : 'breezeHomeGradDark'})`}
                  fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
                  fontSize="22"
                  fontWeight="600"
                  letterSpacing="5.2"
                >
                  BREEZE
                </text>
              </svg>
            )}
          </div>
        )}

        {/* Clean Flat Pill Search Bar */}
        {customization.showSearchPart && (
          <form onSubmit={handleSubmit} autoComplete="off" className={`w-full ${compact ? 'mb-4' : 'mb-6'}`}>
            <div
              className="flex items-center w-full px-1.5"
              style={{
                height: compact ? 42 : 49,
                borderRadius: `${searchRadiusPx}px`,
                backgroundColor: light
                  ? `rgba(0, 0, 0, ${fillAlpha})`
                  : `rgba(255, 255, 255, ${fillAlpha})`,
                border:
                  customization.searchBorderWidthPx > 0
                    ? `${customization.searchBorderWidthPx}px solid ${pillBorderColor}`
                    : 'none',
                transition: 'border-color 0.2s ease, background-color 0.2s ease',
              }}
            >
              {customization.showEngineButton && (
                <button
                  type="button"
                  onClick={() => onCycleSearchEngine?.()}
                  aria-label={`Search engine: ${engineMeta.label} (tap to switch)`}
                  title={`Search engine: ${engineMeta.label} (tap to switch)`}
                  className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 active:scale-90 hover:bg-white/10"
                >
                  <SearchEngineIcon engine={searchEngine} size={18} />
                </button>
              )}

              {customization.inlineSearchInput ? (
                <input
                  type="text"
                  readOnly={compact}
                  value={compact ? '' : queryText}
                  onChange={(e) => {
                    if (!compact) setQueryText(e.target.value);
                  }}
                  onFocus={() => {
                    if (!compact) setInputFocused(true);
                  }}
                  onBlur={() => setInputFocused(false)}
                  placeholder={`Search ${engineMeta.label} or type a URL`}
                  enterKeyHint="go"
                  className="flex-1 w-full h-full bg-transparent outline-none px-2 text-[15px]"
                  style={{ color: fgColor }}
                />
              ) : (
                <button
                  type="button"
                  onClick={onSearchClick}
                  className="flex-1 h-full px-2 flex items-center justify-between gap-2 text-left text-[14.5px] truncate cursor-pointer"
                  style={{ color: mutedColor }}
                >
                  <span className="truncate">{`Search ${engineMeta.label}…`}</span>
                  <span
                    className="shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full border"
                    style={{
                      borderColor: hairlineColor,
                      backgroundColor: light ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)',
                      color: mutedColor,
                    }}
                  >
                    Omnibox
                  </span>
                </button>
              )}

              {!compact && customization.inlineSearchInput && queryText.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQueryText('')}
                  aria-label="Clear search"
                  title="Clear"
                  className="shrink-0 w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 active:scale-90 hover:bg-white/10"
                  style={{ color: mutedColor }}
                >
                  <VishIcon type="CLOSE" size={18} />
                </button>
              )}

              <button
                type="submit"
                aria-label="Search or go"
                title="Search"
                className="shrink-0 w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 active:scale-90 hover:bg-white/10"
                style={{ color: mutedColor }}
              >
                <VishIcon type="ARROW_RIGHT" size={19} />
              </button>
            </div>
          </form>
        )}

        {/* Quick Shortcuts Row — Aligned edge-to-edge with Search Bar */}
        {customization.showShortcuts && shortcutMeta.length > 0 && (
          <nav
            aria-label="Quick shortcuts"
            className="w-full grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${Math.min(shortcutMeta.length, 5)}, minmax(0, 1fr))`,
            }}
          >
            {shortcutMeta.map((item) => {
              const activeIncog = isIncognito && item.id === 'incognito';
              const shape = getTileContainerStyle(
                shortcutLayout,
                light,
                isIncognito,
                item.id,
                activeIncog
              );
              const isFullWidthTile =
                shortcutLayout === 'pill' ||
                shortcutLayout === 'squircle' ||
                shortcutLayout === 'material_dynamic';
              const scaledCircle = Math.max(
                compact ? 38 : 44,
                Math.min(compact ? 48 : 54, shortcutIconSize + (compact ? 20 : 26))
              );
              const tileHeight =
                shortcutLayout === 'pill'
                  ? compact
                    ? 36
                    : 42
                  : Math.max(compact ? 38 : 44, Math.min(compact ? 48 : 54, shortcutIconSize + (compact ? 20 : 25)));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  aria-label={item.label}
                  className="w-full min-w-0 flex flex-col items-center gap-1.5 cursor-pointer transition-all duration-150 active:scale-93"
                  style={{
                    color: activeIncog
                      ? light
                        ? '#7c3aed'
                        : '#c084fc'
                      : shortcutColor,
                  }}
                >
                  <span
                    className="flex items-center justify-center transition-all duration-200"
                    style={{
                      width: shortcutLayout === 'flat' ? undefined : isFullWidthTile ? '100%' : scaledCircle,
                      height: shortcutLayout === 'flat' ? undefined : isFullWidthTile ? tileHeight : scaledCircle,
                      padding: shortcutLayout === 'flat' ? 6 : 0,
                      color: shape.iconColor,
                      ...shape.style,
                    }}
                  >
                    <ShortcutIconSvg id={item.id} size={shortcutIconSize} />
                  </span>
                  {customization.shortcutStyle !== 'icon_only' && (
                    <span className="w-full text-center text-[10.5px] font-medium tracking-[0.01em] truncate">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Elegant Incognito Privacy Info Card — Shown instead of Favorites & Recent Activity */}
        {isIncognito && (
          <section
            aria-label="Incognito privacy info"
            className={`w-full ${compact ? 'mt-4' : 'mt-6'}`}
          >
            <div
              className="relative w-full rounded-[20px] border overflow-hidden"
              style={{
                backgroundColor: subtleCardBg,
                borderColor: 'rgba(192, 132, 252, 0.22)',
                backdropFilter: 'blur(12px)',
                boxShadow: '0 10px 30px rgba(9, 4, 20, 0.34)',
              }}
            >
              {/* Subtle top accent sheen echoing the Incognito logo gradient */}
              <div
                aria-hidden="true"
                className="h-[2px] w-full"
                style={{
                  backgroundImage:
                    'linear-gradient(90deg, rgba(244, 114, 182, 0.65) 0%, rgba(168, 85, 247, 0.85) 50%, rgba(34, 211, 238, 0.65) 100%)',
                }}
              />

              <div className={compact ? 'px-3.5 pt-3 pb-2.5' : 'px-4 pt-4 pb-3.5'}>
                <div className="flex items-center gap-3">
                  <span
                    className={`${compact ? 'w-8 h-8' : 'w-9 h-9'} rounded-full flex items-center justify-center shrink-0`}
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(244, 114, 182, 0.22), rgba(168, 85, 247, 0.26), rgba(34, 211, 238, 0.18))',
                      border: '1px solid rgba(192, 132, 252, 0.35)',
                      color: '#e9d5ff',
                    }}
                  >
                    <VishIcon type="INCOGNITO" size={compact ? 16 : 19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2
                      className={`${compact ? 'text-[12.5px]' : 'text-[14.5px]'} font-semibold leading-tight`}
                      style={{ color: '#f6f1ff' }}
                    >
                      You&apos;ve gone Incognito
                    </h2>
                    <p
                      className={`${compact ? 'text-[10.5px]' : 'text-[12px]'} mt-0.5 leading-snug`}
                      style={{ color: mutedColor }}
                    >
                      Browse privately — Breeze won&apos;t save your activity on this device.
                    </p>
                  </div>
                </div>
              </div>

              <div
                className="border-t divide-y"
                style={{ borderColor: hairlineColor }}
              >
                {(
                  [
                    {
                      icon: 'CLEAR_DATA' as const,
                      title: 'No data stored',
                      desc: 'History, cookies, site data & form entries clear when Incognito closes.',
                    },
                    {
                      icon: 'BAN' as const,
                      title: 'Third-party cookies blocked',
                      desc: 'Cross-site tracking cookies are blocked automatically by default.',
                    },
                    {
                      icon: 'SHIELD_CHECK' as const,
                      title: 'Trackers & ads shielded',
                      desc: 'Built-in protection blocks intrusive ads and analytics scripts.',
                    },
                    {
                      icon: 'EYE_OFF' as const,
                      title: 'What stays visible',
                      desc: 'Downloads and bookmarks you save, plus sites and your network provider.',
                    },
                  ]
                )
                  .slice(0, compact ? 2 : 4)
                  .map((item) => (
                    <div
                      key={item.title}
                      className={`${compact ? 'px-3.5 py-2' : 'px-4 py-3'} flex items-start gap-3`}
                      style={{ borderColor: hairlineColor }}
                    >
                      <span
                        className={`${compact ? 'w-6 h-6 mt-0.5' : 'w-7 h-7 mt-0.5'} rounded-full flex items-center justify-center shrink-0`}
                        style={{
                          backgroundColor: 'rgba(168, 85, 247, 0.16)',
                          color: '#d8b4fe',
                        }}
                      >
                        <VishIcon type={item.icon} size={compact ? 14 : 16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`${compact ? 'text-[11.5px]' : 'text-[13px]'} font-medium leading-tight`}
                          style={{ color: '#f3ecff' }}
                        >
                          {item.title}
                        </div>
                        <div
                          className={`${compact ? 'text-[10px]' : 'text-[11.5px]'} mt-0.5 leading-snug`}
                          style={{ color: mutedColor }}
                        >
                          {item.desc}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </section>
        )}

        {/* Favorite Sites Below Shortcuts — Aligned edge-to-edge with Search Bar */}
        {showFavorites && (
          <section
            aria-label="Favorite sites"
            className={`w-full ${compact ? 'mt-4' : 'mt-6'}`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span
                className="text-[10.5px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: mutedColor }}
              >
                Favorites
              </span>
              <button
                type="button"
                onClick={openAddFavoriteModal}
                aria-label="Add favorite shortcut"
                title="Add favorite"
                className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-all duration-150 active:scale-90 hover:opacity-90"
                style={{
                  backgroundColor: light ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.075)',
                  borderColor: hairlineColor,
                  color: fgColor,
                }}
              >
                <VishIcon type="PLUS" size={16} />
              </button>
            </div>

            {speedDial.length === 0 ? (
              <button
                type="button"
                onClick={openAddFavoriteModal}
                className="w-full px-3.5 py-3 rounded-2xl border border-dashed text-[12px] flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-85 active:scale-[0.99]"
                style={{
                  backgroundColor: subtleCardBg,
                  borderColor: hairlineColor,
                  color: mutedColor,
                }}
              >
                <VishIcon type="PLUS" size={15} />
                <span>Add your first favorite site</span>
              </button>
            ) : favoritesLayout === 'pill' ? (
              <div className={compact ? 'w-full grid grid-cols-2 gap-2.5' : 'w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5'}>
                {speedDial.slice(0, compact ? 4 : 8).map((tile) => {
                  const shape = getTileContainerStyle(
                    'pill',
                    light,
                    isIncognito,
                    tile.title || tile.url
                  );
                  const badgeTint = getTileContainerStyle(
                    'material_dynamic',
                    light,
                    isIncognito,
                    tile.title || tile.url
                  );
                  const letter = (tile.title || getHostLabel(tile.url) || 'B')
                    .slice(0, 1)
                    .toUpperCase();
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      {...makeFavPointerHandlers(tile)}
                      className="w-full px-2.5 flex items-center gap-2.5 cursor-pointer select-none tm-no-callout transition-all duration-150 active:scale-[0.97]"
                      style={{
                        height: compact ? 42 : 48,
                        color: fgColor,
                        ...shape.style,
                      }}
                      title={tile.url}
                    >
                      <span
                        className="shrink-0 flex items-center justify-center rounded-full font-semibold text-[13px]"
                        style={{
                          width: compact ? 26 : 30,
                          height: compact ? 26 : 30,
                          backgroundColor: badgeTint.style.backgroundColor,
                          color: badgeTint.iconColor ?? fgColor,
                        }}
                      >
                        {letter}
                      </span>
                      <span
                        className="flex-1 min-w-0 text-left text-[12.5px] font-medium truncate"
                        style={{ color: fgColor }}
                      >
                        {tile.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={compact ? 'w-full grid grid-cols-4 gap-2' : 'w-full grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2 sm:gap-3'}>
                {speedDial.slice(0, compact ? 4 : 8).map((tile) => {
                  const shape = getTileContainerStyle(
                    favoritesLayout,
                    light,
                    isIncognito,
                    tile.title || tile.url
                  );
                  const letter = (tile.title || getHostLabel(tile.url) || 'B')
                    .slice(0, 1)
                    .toUpperCase();
                  const isWideTile =
                    favoritesLayout === 'squircle' || favoritesLayout === 'material_dynamic';
                  const roundSize = compact ? 42 : 48;
                  const wideHeight = compact ? 42 : 50;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      {...makeFavPointerHandlers(tile)}
                      className="w-full min-w-0 flex flex-col items-center gap-1.5 cursor-pointer select-none tm-no-callout transition-all duration-150 active:scale-93"
                      style={{ color: fgColor }}
                      title={tile.url}
                    >
                      <span
                        className="flex items-center justify-center font-semibold text-[16px] transition-all duration-200"
                        style={{
                          width: isWideTile ? '100%' : roundSize,
                          height: isWideTile ? wideHeight : roundSize,
                          color: shape.iconColor ?? fgColor,
                          ...shape.style,
                        }}
                      >
                        {letter}
                      </span>
                      <span
                        className="w-full text-center text-[11px] font-medium truncate"
                        style={{ color: shortcutColor }}
                      >
                        {tile.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Recent Activity Below Favorite Sites — Aligned edge-to-edge with Search Bar */}
        {showRecentActivity && (
          <section
            aria-label="Recent activity"
            className={`w-full ${compact ? 'mt-4' : 'mt-6'}`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className="text-[10.5px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: mutedColor }}
              >
                Recent activity
              </span>
              {recentHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenHistory?.()}
                  className="text-[11px] font-medium cursor-pointer transition-opacity hover:opacity-80"
                  style={{ color: mutedColor }}
                >
                  See all
                </button>
              )}
            </div>

            {displayedRecent.length === 0 ? (
              <div
                className="w-full px-3.5 py-2.5 rounded-2xl border text-[12px] flex items-center justify-between"
                style={{
                  backgroundColor: subtleCardBg,
                  borderColor: hairlineColor,
                  color: mutedColor,
                }}
              >
                <span>No recent activity yet</span>
                <span className="text-[11px] opacity-75">Visits appear here</span>
              </div>
            ) : (
              <div
                className={
                  compact
                    ? 'w-full rounded-2xl border overflow-hidden divide-y'
                    : 'w-full rounded-2xl border overflow-hidden divide-y md:divide-y-0 md:grid md:grid-cols-2'
                }
                style={{
                  backgroundColor: subtleCardBg,
                  borderColor: hairlineColor,
                }}
              >
                {displayedRecent.map((entry) => {
                  const host = getHostLabel(entry.url);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        if (compact) return;
                        if (onOpenHistoryUrl) onOpenHistoryUrl(entry.url, entry.title);
                        else onSubmitQuery?.(entry.url);
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer transition-colors hover:bg-white/[0.04] active:scale-[0.99]"
                      style={{ borderColor: hairlineColor }}
                    >
                      <span
                        className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[11px] font-semibold"
                        style={{
                          backgroundColor: light
                            ? 'rgba(0,0,0,0.06)'
                            : 'rgba(255,255,255,0.08)',
                          color: fgColor,
                        }}
                      >
                        {(entry.title || host || 'B').slice(0, 1).toUpperCase()}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span
                          className="block text-[12.5px] font-medium truncate"
                          style={{ color: fgColor }}
                        >
                          {entry.title || host}
                        </span>
                        <span
                          className="block text-[11px] truncate"
                          style={{ color: mutedColor }}
                        >
                          {host}
                        </span>
                      </span>
                      <span
                        className="text-[10.5px] shrink-0"
                        style={{ color: mutedColor }}
                      >
                        {formatRelativeTime(entry.timestampMs)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>

    {/* Compact Long-Press Shortcut Options Popup (same size as Add/Edit popup) */}
    {!compact && favMenuTile && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 vish-fade-in"
        style={{ backgroundColor: 'var(--vish-scrim)' }}
        onClick={() => setFavMenuTile(null)}
        role="dialog"
        aria-modal="true"
        aria-label="Shortcut options"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[320px] rounded-[22px] border p-4 flex flex-col gap-2 vish-modal-in"
          style={{
            backgroundColor: 'var(--vish-surface)',
            borderColor: 'var(--vish-outline)',
            color: 'var(--vish-on-surface)',
            boxShadow: 'var(--breeze-modal-shadow)',
          }}
        >
          <div className="flex items-center gap-2.5 pb-2 border-b" style={{ borderColor: 'var(--breeze-divider)' }}>
            <span
              className="w-9 h-9 rounded-full flex items-center justify-center font-semibold text-[14px] shrink-0"
              style={{
                backgroundColor: 'var(--vish-primary-soft)',
                color: 'var(--vish-primary)',
              }}
            >
              {(favMenuTile.title || getHostLabel(favMenuTile.url) || 'B').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold truncate">{favMenuTile.title}</div>
              <div className="text-[11.5px] truncate" style={{ color: 'var(--vish-on-surface-variant)' }}>
                {getHostLabel(favMenuTile.url)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openEditFavoriteModal(favMenuTile)}
            className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left transition-colors"
          >
            <VishIcon type="EDIT" size={18} color="var(--vish-primary)" />
            <span>Edit Shortcut</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onDeleteFavorite?.(favMenuTile.id);
              setFavMenuTile(null);
            }}
            className="w-full h-[42px] px-3 rounded-[13px] flex items-center gap-3 text-[13.5px] font-medium cursor-pointer breeze-hover text-left transition-colors"
            style={{ color: 'var(--breeze-danger)' }}
          >
            <VishIcon type="TRASH" size={18} color="var(--breeze-danger)" />
            <span>Delete Shortcut</span>
          </button>

          <button
            type="button"
            onClick={() => setFavMenuTile(null)}
            className="w-full h-[38px] mt-0.5 rounded-[12px] border text-[12.5px] font-semibold cursor-pointer breeze-hover transition-colors"
            style={{
              backgroundColor: 'var(--vish-surface-variant)',
              borderColor: 'var(--vish-outline)',
              color: 'var(--vish-on-surface)',
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    )}

    {/* Compact Add / Edit Favorite Shortcut Popup */}
    {!compact && favEditorOpen && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 vish-fade-in"
        style={{ backgroundColor: 'var(--vish-scrim)' }}
        onClick={() => setFavEditorOpen(false)}
        role="dialog"
        aria-modal="true"
        aria-label={editingFavId ? 'Edit shortcut' : 'Add favorite shortcut'}
      >
        <form
          onSubmit={handleSaveFavorite}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[320px] rounded-[22px] border p-4 flex flex-col gap-3 vish-modal-in"
          style={{
            backgroundColor: 'var(--vish-surface)',
            borderColor: 'var(--vish-outline)',
            color: 'var(--vish-on-surface)',
            boxShadow: 'var(--breeze-modal-shadow)',
          }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold">
              {editingFavId ? 'Edit Shortcut' : 'Add Favorite'}
            </h3>
            <button
              type="button"
              onClick={() => setFavEditorOpen(false)}
              aria-label="Close"
              className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
              style={{ color: 'var(--vish-on-surface-variant)' }}
            >
              <VishIcon type="CLOSE" size={16} />
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium" style={{ color: 'var(--vish-on-surface-variant)' }}>
              Name
            </span>
            <input
              type="text"
              value={favNameInput}
              maxLength={28}
              placeholder="e.g. GitHub"
              onChange={(e) => {
                setFavNameInput(e.target.value);
                if (favError) setFavError(null);
              }}
              className="w-full h-[40px] px-3 rounded-[12px] border text-[13.5px] outline-none"
              style={{
                backgroundColor: 'var(--vish-surface-variant)',
                borderColor: 'var(--vish-outline)',
                color: 'var(--vish-on-surface)',
              }}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium" style={{ color: 'var(--vish-on-surface-variant)' }}>
              Link
            </span>
            <input
              type="text"
              inputMode="url"
              autoFocus
              value={favUrlInput}
              placeholder="https://example.com"
              onChange={(e) => {
                setFavUrlInput(e.target.value);
                if (favError) setFavError(null);
              }}
              className="w-full h-[40px] px-3 rounded-[12px] border text-[13.5px] outline-none"
              style={{
                backgroundColor: 'var(--vish-surface-variant)',
                borderColor: favError ? 'var(--breeze-danger)' : 'var(--vish-outline)',
                color: 'var(--vish-on-surface)',
              }}
            />
          </label>

          {favError && (
            <p className="text-[11.5px] -mt-1" style={{ color: 'var(--breeze-danger)' }}>
              {favError}
            </p>
          )}

          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setFavEditorOpen(false)}
              className="flex-1 h-[38px] rounded-[12px] border text-[13px] font-semibold cursor-pointer breeze-hover transition-colors"
              style={{
                backgroundColor: 'var(--vish-surface-variant)',
                borderColor: 'var(--vish-outline)',
                color: 'var(--vish-on-surface)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 h-[38px] rounded-[12px] text-[13px] font-semibold cursor-pointer transition-opacity active:opacity-85"
              style={{
                backgroundColor: 'var(--vish-primary)',
                color: 'var(--vish-on-primary)',
              }}
            >
              Save
            </button>
          </div>
        </form>
      </div>
    )}
    </div>
  );
};
