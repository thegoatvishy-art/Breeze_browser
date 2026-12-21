import React, { useEffect, useRef, useState } from 'react';
import { extractHost } from '../core/vishUrl';
import { BrowserTab, ToolbarGestureMapping } from '../state/extraDataModels';
import {
  getSearchEngineMeta,
  SEARCH_ENGINES,
  SearchEngineOption,
  ToolbarUiMode,
  UrlFieldContent,
} from '../state/settingsModels';
import { SearchEngineIcon, VishIcon, VishIconType } from './VishIcon';

function formatAddressText(tab: BrowserTab, urlFieldContent: UrlFieldContent): string {
  if (tab.isHome) return tab.isIncognito ? 'Incognito' : 'Homepage';
  if (urlFieldContent === UrlFieldContent.URL) return tab.url;
  if (urlFieldContent === UrlFieldContent.DOMAIN) {
    return extractHost(tab.url) || tab.url;
  }
  return tab.title || tab.url;
}

interface SearchCoreProps {
  tab: BrowserTab;
  tabCount: number;
  urlFieldContent: UrlFieldContent;
  searchEngine: SearchEngineOption;
  swipeEnabled: boolean;
  siteAdBlockEnabled: boolean;
  onSelectSearchEngine: (engine: SearchEngineOption) => void;
  onOmniboxClick: () => void;
  onActionClick: () => void;
  onGrabberClick: () => void;
  onSwipeBack: () => void;
  onSwipeForward: () => void;
  onSwipePrevTab?: () => void;
  onSwipeNextTab?: () => void;
  onOpenSiteConfig: () => void;
  onOpenCookies: () => void;
  onOpenCertificate: () => void;
  onToggleSiteAdBlock: (enabled: boolean) => void;
  grabberCount?: number;
  className?: string;
}

export const VishTwoStateSearchCore: React.FC<SearchCoreProps> = ({
  tab,
  tabCount,
  urlFieldContent,
  searchEngine,
  swipeEnabled,
  siteAdBlockEnabled,
  onSelectSearchEngine,
  onOmniboxClick,
  onActionClick,
  onGrabberClick,
  onSwipeBack,
  onSwipeForward,
  onSwipePrevTab,
  onSwipeNextTab,
  onOpenSiteConfig,
  onOpenCookies,
  onOpenCertificate,
  onToggleSiteAdBlock,
  grabberCount = 0,
  className = '',
}) => {
  const [showEngineMenu, setShowEngineMenu] = useState(false);
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartXRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const swipedRef = useRef(false);

  const meta = getSearchEngineMeta(searchEngine);
  const displayText = formatAddressText(tab, urlFieldContent);
  const host = tab.url ? extractHost(tab.url) ?? '' : '';

  const canSwipeRight =
    (swipeEnabled && tab.canGoBack) || (tabCount > 1 && Boolean(onSwipePrevTab));
  const canSwipeLeft =
    (swipeEnabled && tab.canGoForward) || (tabCount > 1 && Boolean(onSwipeNextTab));

  const rightLabel =
    swipeEnabled && tab.canGoBack
      ? 'Back'
      : tabCount > 1 && onSwipePrevTab
        ? 'Prev tab'
        : '';
  const leftLabel =
    swipeEnabled && tab.canGoForward
      ? 'Forward'
      : tabCount > 1 && onSwipeNextTab
        ? 'Next tab'
        : '';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwipeRight && !canSwipeLeft) return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    swipedRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || dragStartYRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    const dy = e.clientY - dragStartYRef.current;
    if (!isDragging && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
      setIsDragging(true);
    }
    if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
      const allowed = (dx > 0 && canSwipeRight) || (dx < 0 && canSwipeLeft);
      const damped = allowed ? Math.max(-52, Math.min(52, dx * 0.48)) : Math.max(-14, Math.min(14, dx * 0.14));
      setDragOffset(damped);
    }
  };

  const finishDrag = (dx: number, pointerId?: number, el?: HTMLDivElement) => {
    if (pointerId !== undefined && el) {
      try {
        el.releasePointerCapture(pointerId);
      } catch {
        // Ignore
      }
    }
    dragStartXRef.current = null;
    dragStartYRef.current = null;
    setIsDragging(false);
    setDragOffset(0);

    if (Math.abs(dx) >= 42) {
      swipedRef.current = true;
      if (dx > 0) {
        if (swipeEnabled && tab.canGoBack) onSwipeBack();
        else if (tabCount > 1 && onSwipePrevTab) onSwipePrevTab();
      } else {
        if (swipeEnabled && tab.canGoForward) onSwipeForward();
        else if (tabCount > 1 && onSwipeNextTab) onSwipeNextTab();
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    finishDrag(dx, e.pointerId, e.currentTarget);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    finishDrag(0, e.pointerId, e.currentTarget);
  };

  const handlePillClick = () => {
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    onOmniboxClick();
  };

  const showRightHint = dragOffset >= 24 && Boolean(rightLabel);
  const showLeftHint = dragOffset <= -24 && Boolean(leftLabel);

  return (
    <div className={`relative flex items-center gap-1.5 min-w-0 ${className}`}>
      {/* State A = Search Engine Badge | State B = Security Icon */}
      <div className="relative shrink-0">
        {tab.isHome ? (
          <>
            <button
              type="button"
              onClick={() => setShowEngineMenu((v) => !v)}
              aria-label={`Search engine: ${meta.label}`}
              title={`Search engine: ${meta.label}`}
              className="w-[34px] h-[34px] rounded-[10px] flex items-center justify-center cursor-pointer vish-icon-btn"
              style={{
                backgroundColor: 'var(--vish-surface-variant)',
                color: 'var(--vish-on-surface)',
              }}
            >
              <SearchEngineIcon engine={searchEngine} size={18} />
            </button>
            {showEngineMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowEngineMenu(false)} />
                <div
                  className="absolute left-0 top-10 z-50 w-48 rounded-xl border py-1.5 shadow-xl vish-popover-in"
                  style={{
                    backgroundColor: 'var(--vish-surface)',
                    borderColor: 'var(--vish-outline)',
                  }}
                >
                  {SEARCH_ENGINES.map((eng) => {
                    const active = eng.wire === searchEngine;
                    return (
                      <button
                        key={eng.wire}
                        type="button"
                        onClick={() => {
                          setShowEngineMenu(false);
                          onSelectSearchEngine(eng.wire);
                        }}
                        className="w-full px-3.5 py-2 text-left text-[14px] flex items-center gap-2.5 vish-row-interactive cursor-pointer"
                        style={{
                          color: active ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
                          fontWeight: active ? 600 : 400,
                        }}
                      >
                        <SearchEngineIcon engine={eng.wire} size={16} />
                        <span className="flex-1 truncate">{eng.label}</span>
                        {active && <VishIcon type="CHECK_CIRCLE" size={14} color="var(--vish-primary)" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowSecurityMenu((v) => !v)}
              aria-label={
                tab.isIncognito
                  ? 'Incognito session'
                  : tab.url.startsWith('https://')
                    ? 'Connection is secure (HTTPS)'
                    : 'Not secure (HTTP)'
              }
              title={
                tab.isIncognito
                  ? 'Incognito session'
                  : tab.url.startsWith('https://')
                    ? 'Connection is secure (HTTPS)'
                    : 'Not secure (HTTP)'
              }
              className="w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
            >
              <VishIcon
                type={
                  tab.isIncognito
                    ? 'INCOGNITO'
                    : tab.url.startsWith('https://')
                      ? 'SHIELD_CHECK'
                      : 'UNLOCK'
                }
                size={18}
                color={
                  tab.isIncognito || tab.url.startsWith('https://')
                    ? 'var(--vish-primary)'
                    : 'var(--vish-error)'
                }
              />
            </button>
            {showSecurityMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowSecurityMenu(false)} />
                <div
                  className="absolute left-0 top-10 z-50 w-60 rounded-xl border py-1.5 shadow-xl vish-popover-in"
                  style={{
                    backgroundColor: 'var(--vish-surface)',
                    borderColor: 'var(--vish-outline)',
                  }}
                >
                  <div
                    className="px-3.5 py-2 border-b mb-1 flex items-center gap-2"
                    style={{ borderColor: 'var(--vish-outline)' }}
                  >
                    <VishIcon
                      type={
                        tab.isIncognito
                          ? 'INCOGNITO'
                          : tab.url.startsWith('https://')
                            ? 'SHIELD_CHECK'
                            : 'SHIELD_ALERT'
                      }
                      size={16}
                      color={
                        tab.isIncognito || tab.url.startsWith('https://')
                          ? 'var(--vish-primary)'
                          : 'var(--vish-error)'
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-[12px] font-medium truncate"
                        style={{
                          color:
                            tab.isIncognito || tab.url.startsWith('https://')
                              ? 'var(--vish-primary)'
                              : 'var(--vish-error)',
                        }}
                      >
                        {tab.url.startsWith('https://')
                          ? 'Connection is secure'
                          : tab.isIncognito
                            ? 'Incognito session'
                            : 'Connection not secure'}
                      </div>
                      {host && (
                        <div
                          className="text-[11px] truncate"
                          style={{ color: 'var(--vish-on-surface-variant)' }}
                        >
                          {host}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSecurityMenu(false);
                      onOpenSiteConfig();
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-3 text-[14px] vish-row-interactive cursor-pointer"
                  >
                    <VishIcon type="SETTINGS" size={17} />
                    <span>Site Configuration</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSecurityMenu(false);
                      onOpenCookies();
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-3 text-[14px] vish-row-interactive cursor-pointer"
                  >
                    <VishIcon type="CLEAR_DATA" size={17} />
                    <span>Cookies</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSecurityMenu(false);
                      onOpenCertificate();
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-3 text-[14px] vish-row-interactive cursor-pointer"
                  >
                    <VishIcon type="LOCK" size={17} />
                    <span>Certificate</span>
                  </button>
                  <div className="my-1 border-t" style={{ borderColor: 'var(--vish-outline)' }} />
                  <div
                    className="w-full px-3.5 py-2 flex items-center gap-3 cursor-pointer vish-row-interactive"
                    onClick={() => onToggleSiteAdBlock(!siteAdBlockEnabled)}
                  >
                    <VishIcon type="TOOLBARS" size={17} />
                    <span className="text-[14px] flex-1">Ad blocking</span>
                    <VishSwitch checked={siteAdBlockEnabled} onChange={onToggleSiteAdBlock} />
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Pill Search Bar — smooth GPU swipe right = Back / Prev tab, swipe left = Forward / Next tab */}
      <div className="relative flex-1 min-w-0">
        {(showRightHint || showLeftHint) && (
          <div
            className="pointer-events-none absolute inset-y-0 z-10 flex items-center px-2.5 text-[11px] font-medium vish-fade-in"
            style={{
              left: showRightHint ? 0 : undefined,
              right: showLeftHint ? 0 : undefined,
              color: 'var(--vish-primary)',
            }}
          >
            {showRightHint ? `← ${rightLabel}` : `${leftLabel} →`}
          </div>
        )}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onClick={handlePillClick}
          className="w-full h-[36px] rounded-[18px] px-3 flex items-center gap-2 cursor-pointer select-none touch-pan-y"
          style={{
            backgroundColor: 'var(--vish-surface-variant)',
            transform: `translate3d(${dragOffset}px, 0, 0)`,
            transition: isDragging
              ? 'none'
              : 'transform 260ms var(--vish-ease-out), background-color 160ms ease',
            willChange: 'transform',
          }}
        >
          <span
            className="flex-1 min-w-0 truncate text-[14px] transition-opacity duration-150"
            style={{
              color: 'var(--vish-on-surface)',
              opacity: showRightHint || showLeftHint ? 0.55 : 1,
            }}
          >
            {displayText}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onActionClick();
            }}
            aria-label={tab.isLoading ? 'Stop' : tab.isHome ? 'QR Scan' : 'Reload'}
            className="w-[26px] h-[26px] rounded-full flex items-center justify-center shrink-0 cursor-pointer vish-icon-btn"
          >
            <VishIcon
              type={tab.isLoading ? 'CLOSE' : tab.isHome ? 'QR_SCAN' : 'RELOAD'}
              size={17}
              color="var(--vish-on-surface-variant)"
              className={tab.isLoading ? 'vish-spin' : ''}
            />
          </button>
        </div>
      </div>

      {/* Dedicated Grabber Icon with media count badge */}
      <button
        type="button"
        onClick={onGrabberClick}
        aria-label={grabberCount > 0 ? `Grabber (${grabberCount} media found)` : 'Grabber'}
        title={grabberCount > 0 ? `${grabberCount} video/audio found` : 'Grabber'}
        className="relative w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 cursor-pointer vish-icon-btn"
      >
        <VishIcon
          type="GRABBER"
          size={21}
          color={grabberCount > 0 ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)'}
        />
        {grabberCount > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full flex items-center justify-center text-[9px] font-bold leading-none tabular-nums shadow-sm vish-pop"
            style={{
              backgroundColor: 'var(--vish-primary)',
              color: 'var(--vish-on-primary)',
            }}
          >
            {grabberCount > 99 ? '99+' : grabberCount}
          </span>
        )}
      </button>
    </div>
  );
};

export const VishSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={(e) => {
      e.stopPropagation();
      onChange(!checked);
    }}
    className="relative w-[50px] h-[28px] rounded-full shrink-0 cursor-pointer active:scale-95 flex items-center"
    style={{
      backgroundColor: checked ? 'var(--vish-primary)' : 'var(--breeze-switch-off)',
      border: checked ? '1.5px solid var(--vish-primary)' : '1.5px solid var(--vish-outline)',
      transition: 'background-color 200ms ease, border-color 200ms ease, transform 140ms var(--vish-ease-out)',
    }}
  >
    <span
      className="flex items-center justify-center rounded-full shadow-sm"
      style={{
        width: checked ? 22 : 16,
        height: checked ? 22 : 16,
        transform: checked ? 'translate3d(24px, 0, 0)' : 'translate3d(4px, 0, 0)',
        backgroundColor: checked ? '#ffffff' : 'var(--breeze-knob-off)',
        transition:
          'transform 220ms var(--vish-ease-spring), width 180ms var(--vish-ease-out), height 180ms var(--vish-ease-out), background-color 180ms ease',
      }}
    >
      {checked && (
        <svg
          width="13"
          height="13"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3.2 8.2L6.5 11.5L12.8 4.8"
            stroke="var(--vish-primary)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  </button>
);

export const ToolbarIconButton: React.FC<{
  icon: VishIconType;
  label: string;
  enabled?: boolean;
  gesture?: ToolbarGestureMapping;
  onGestureAction?: (actionId: string) => void;
  onClick: () => void;
}> = ({ icon, label, enabled = true, gesture, onGestureAction, onClick }) => {
  const [nudge, setNudge] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const consumedRef = useRef(false);

  const clearTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const hasLongPress = Boolean(gesture && gesture.longPressAction !== 'none' && onGestureAction);
  const hasSwipe = Boolean(gesture && gesture.swipeAction !== 'none' && onGestureAction);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    consumedRef.current = false;
    startRef.current = { x: e.clientX, y: e.clientY };
    if (hasLongPress && gesture) {
      longPressTimerRef.current = window.setTimeout(() => {
        consumedRef.current = true;
        onGestureAction?.(gesture.longPressAction);
      }, 420);
    }
    if (hasSwipe) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!startRef.current) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    if (Math.hypot(dx, dy) > 8) {
      clearTimer();
    }
    if (hasSwipe && Math.hypot(dx, dy) > 6) {
      setDragging(true);
      setNudge({
        x: Math.max(-14, Math.min(14, dx * 0.25)),
        y: Math.max(-14, Math.min(14, dy * 0.25)),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    clearTimer();
    const start = startRef.current;
    startRef.current = null;
    setDragging(false);
    setNudge({ x: 0, y: 0 });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (!start || consumedRef.current) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (hasSwipe && gesture && Math.hypot(dx, dy) >= 28) {
      consumedRef.current = true;
      onGestureAction?.(gesture.swipeAction);
    }
  };

  const handlePointerCancel = () => {
    clearTimer();
    startRef.current = null;
    setDragging(false);
    setNudge({ x: 0, y: 0 });
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClick={() => {
        if (consumedRef.current) {
          consumedRef.current = false;
          return;
        }
        onClick();
      }}
      onContextMenu={(e) => {
        if (hasLongPress) e.preventDefault();
      }}
      disabled={!enabled && !hasLongPress && !hasSwipe}
      aria-label={label}
      className="w-[38px] h-[38px] md:w-[40px] md:h-[40px] flex items-center justify-center rounded-full shrink-0 cursor-pointer disabled:cursor-default vish-icon-btn touch-none"
      style={{
        color: 'var(--vish-on-surface)',
        opacity: enabled ? 1 : 0.34,
        transform: nudge.x || nudge.y ? `translate3d(${nudge.x}px, ${nudge.y}px, 0)` : undefined,
        transition: dragging
          ? 'none'
          : 'transform 180ms var(--vish-ease-out), background-color 150ms ease, opacity 150ms ease',
      }}
    >
      <VishIcon type={icon} size={22} />
    </button>
  );
};

export const TabCounterButton: React.FC<{
  count: number;
  isIncognito: boolean;
  gesture?: ToolbarGestureMapping;
  onGestureAction?: (actionId: string) => void;
  onClick: () => void;
}> = ({ count, isIncognito, gesture, onGestureAction, onClick }) => {
  const [pop, setPop] = useState(false);
  const prevCountRef = useRef(count);
  const [nudge, setNudge] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const consumedRef = useRef(false);

  useEffect(() => {
    if (prevCountRef.current !== count) {
      prevCountRef.current = count;
      setPop(true);
      const t = window.setTimeout(() => setPop(false), 280);
      return () => window.clearTimeout(t);
    }
  }, [count]);

  const clearTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const hasLongPress = Boolean(gesture && gesture.longPressAction !== 'none' && onGestureAction);
  const hasSwipe = Boolean(gesture && gesture.swipeAction !== 'none' && onGestureAction);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    consumedRef.current = false;
    startRef.current = { x: e.clientX, y: e.clientY };
    if (hasLongPress && gesture) {
      longPressTimerRef.current = window.setTimeout(() => {
        consumedRef.current = true;
        onGestureAction?.(gesture.longPressAction);
      }, 420);
    }
    if (hasSwipe) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!startRef.current) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    if (Math.hypot(dx, dy) > 8) clearTimer();
    if (hasSwipe && Math.hypot(dx, dy) > 6) {
      setDragging(true);
      setNudge({
        x: Math.max(-14, Math.min(14, dx * 0.25)),
        y: Math.max(-14, Math.min(14, dy * 0.25)),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    clearTimer();
    const start = startRef.current;
    startRef.current = null;
    setDragging(false);
    setNudge({ x: 0, y: 0 });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (!start || consumedRef.current) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (hasSwipe && gesture && Math.hypot(dx, dy) >= 28) {
      consumedRef.current = true;
      onGestureAction?.(gesture.swipeAction);
    }
  };

  const handlePointerCancel = () => {
    clearTimer();
    startRef.current = null;
    setDragging(false);
    setNudge({ x: 0, y: 0 });
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClick={() => {
        if (consumedRef.current) {
          consumedRef.current = false;
          return;
        }
        onClick();
      }}
      onContextMenu={(e) => {
        if (hasLongPress) e.preventDefault();
      }}
      aria-label={`${count} tabs`}
      className="w-[38px] h-[38px] flex items-center justify-center rounded-full shrink-0 cursor-pointer vish-icon-btn touch-none"
      style={{
        transform: nudge.x || nudge.y ? `translate3d(${nudge.x}px, ${nudge.y}px, 0)` : undefined,
        transition: dragging
          ? 'none'
          : 'transform 180ms var(--vish-ease-out), background-color 150ms ease',
      }}
    >
      <span
        className={`w-[20px] h-[20px] rounded-[6px] flex items-center justify-center font-bold leading-none tabular-nums transition-colors duration-200 ${
          count >= 10 ? 'text-[9.5px] tracking-[-0.03em]' : 'text-[11px]'
        } ${pop ? 'vish-pop' : ''}`}
        style={{
          border: `1.9px solid ${isIncognito ? 'var(--vish-primary)' : 'var(--vish-on-surface)'}`,
          color: isIncognito ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
        }}
      >
        {count > 99 ? ':D' : count}
      </span>
    </button>
  );
};

export const BottomNavBar: React.FC<{
  tabCount: number;
  canGoBack: boolean;
  canGoForward: boolean;
  isIncognito: boolean;
  showBackForward?: boolean;
  gestureMappings?: ToolbarGestureMapping[];
  onGestureAction?: (actionId: string) => void;
  onPrevTab?: () => void;
  onNextTab?: () => void;
  onBack: () => void;
  onForward: () => void;
  onHome: () => void;
  onTabsClick: () => void;
  onMenuClick: () => void;
}> = ({
  tabCount,
  canGoBack,
  canGoForward,
  isIncognito,
  showBackForward = true,
  gestureMappings = [],
  onGestureAction,
  onPrevTab,
  onNextTab,
  onBack,
  onForward,
  onHome,
  onTabsClick,
  onMenuClick,
}) => {
  const [barDragX, setBarDragX] = useState(0);
  const [barDragging, setBarDragging] = useState(false);
  const barStartXRef = useRef<number | null>(null);
  const barStartYRef = useRef<number | null>(null);
  const barSwipedRef = useRef(false);

  const findGesture = (id: string) => gestureMappings.find((m) => m.buttonId === id);

  const onBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tabCount <= 1 || (!onPrevTab && !onNextTab)) return;
    barStartXRef.current = e.clientX;
    barStartYRef.current = e.clientY;
    barSwipedRef.current = false;
  };

  const onBarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (barStartXRef.current === null || barStartYRef.current === null) return;
    const dx = e.clientX - barStartXRef.current;
    const dy = e.clientY - barStartYRef.current;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      setBarDragging(true);
      setBarDragX(Math.max(-36, Math.min(36, dx * 0.35)));
    }
  };

  const onBarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (barStartXRef.current === null) return;
    const dx = e.clientX - barStartXRef.current;
    const dy = barStartYRef.current !== null ? e.clientY - barStartYRef.current : 0;
    barStartXRef.current = null;
    barStartYRef.current = null;
    setBarDragging(false);
    setBarDragX(0);

    if (tabCount > 1 && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      barSwipedRef.current = true;
      if (dx > 0) onPrevTab?.();
      else onNextTab?.();
    }
  };

  const onBarPointerCancel = () => {
    barStartXRef.current = null;
    barStartYRef.current = null;
    setBarDragging(false);
    setBarDragX(0);
  };

  const guardBarClick = (fn: () => void) => () => {
    if (barSwipedRef.current) {
      barSwipedRef.current = false;
      return;
    }
    fn();
  };

  return (
    <div
      onPointerDown={onBarPointerDown}
      onPointerMove={onBarPointerMove}
      onPointerUp={onBarPointerUp}
      onPointerCancel={onBarPointerCancel}
      className="relative w-full h-[52px] flex items-center justify-evenly shrink-0 border-t overflow-hidden touch-pan-y"
      style={{
        backgroundColor: 'var(--vish-surface)',
        borderColor: 'var(--breeze-divider)',
      }}
    >
      {Math.abs(barDragX) >= 16 && tabCount > 1 && (
        <div
          className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[10px] font-medium px-2 py-0.5 rounded-full vish-fade-in"
          style={{
            backgroundColor: 'var(--vish-surface-variant)',
            color: 'var(--vish-primary)',
          }}
        >
          {barDragX > 0 ? '← Previous tab' : 'Next tab →'}
        </div>
      )}
      <div
        className="w-full h-full flex items-center justify-evenly"
        style={{
          transform: `translate3d(${barDragX}px, 0, 0)`,
          transition: barDragging ? 'none' : 'transform 220ms var(--vish-ease-out)',
          willChange: 'transform',
        }}
      >
        {showBackForward && (
          <>
            <ToolbarIconButton
              icon="BACK"
              label="Go back"
              enabled={canGoBack}
              gesture={findGesture('back')}
              onGestureAction={onGestureAction}
              onClick={guardBarClick(onBack)}
            />
            <ToolbarIconButton
              icon="FORWARD"
              label="Go forward"
              enabled={canGoForward}
              gesture={findGesture('forward')}
              onGestureAction={onGestureAction}
              onClick={guardBarClick(onForward)}
            />
          </>
        )}
        <ToolbarIconButton
          icon="HOME"
          label="Home"
          gesture={findGesture('home')}
          onGestureAction={onGestureAction}
          onClick={guardBarClick(onHome)}
        />
        <TabCounterButton
          count={tabCount}
          isIncognito={isIncognito}
          gesture={findGesture('tabs')}
          onGestureAction={onGestureAction}
          onClick={guardBarClick(onTabsClick)}
        />
        <ToolbarIconButton
          icon="MORE_VERT"
          label="Menu"
          gesture={findGesture('menu')}
          onGestureAction={onGestureAction}
          onClick={guardBarClick(onMenuClick)}
        />
      </div>
    </div>
  );
};

export const HorizontalTabStrip: React.FC<{
  tabs: BrowserTab[];
  activeTabId: number;
  onSelect: (id: number) => void;
  onClose: (id: number) => void;
  onNewTab: () => void;
}> = ({ tabs, activeTabId, onSelect, onClose, onNewTab }) => {
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [activeTabId]);

  return (
    <div
      className="w-full h-[34px] px-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
      style={{ backgroundColor: 'var(--vish-surface-variant)' }}
    >
      {tabs.map((t) => {
        const selected = t.id === activeTabId;
        return (
          <div
            key={t.id}
            ref={selected ? activeRef : undefined}
            onClick={() => onSelect(t.id)}
            className="h-[27px] px-2.5 md:px-3 rounded-[8px] flex items-center gap-1.5 shrink-0 max-w-[150px] md:max-w-[210px] md:min-w-[120px] cursor-pointer active:scale-95"
            style={{
              backgroundColor: selected ? 'var(--vish-surface)' : 'transparent',
              color: selected ? 'var(--vish-on-surface)' : 'var(--vish-on-surface-variant)',
              transition: 'background-color 180ms ease, color 180ms ease, transform 140ms var(--vish-ease-out)',
            }}
          >
            {t.isIncognito && <VishIcon type="INCOGNITO" size={12} />}
            <span className="text-[12px] truncate">{t.title}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose(t.id);
              }}
              aria-label="Close tab"
              className="w-4 h-4 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 vish-icon-btn cursor-pointer"
            >
              <VishIcon type="CLOSE" size={10} />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        onClick={onNewTab}
        className="w-7 h-7 rounded-full flex items-center justify-center text-[18px] leading-none cursor-pointer vish-icon-btn shrink-0"
        style={{ color: 'var(--vish-on-surface-variant)' }}
        aria-label="New tab"
      >
        +
      </button>
    </div>
  );
};

export const SearchEngineToolbar: React.FC<{
  current: SearchEngineOption;
  onSelect: (engine: SearchEngineOption) => void;
}> = ({ current, onSelect }) => (
  <div
    className="w-full h-[38px] px-2 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0"
    style={{ backgroundColor: 'var(--vish-surface)' }}
  >
    {SEARCH_ENGINES.map((eng) => {
      const selected = eng.wire === current;
      return (
        <button
          key={eng.wire}
          type="button"
          onClick={() => onSelect(eng.wire)}
          className="px-3 py-1 rounded-[14px] text-[12px] shrink-0 cursor-pointer vish-chip"
          style={{
            backgroundColor: selected
              ? 'var(--vish-primary-soft)'
              : 'var(--vish-surface-variant)',
            color: selected ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)',
            fontWeight: selected ? 600 : 400,
          }}
        >
          {eng.label}
        </button>
      );
    })}
  </div>
);

export const ReferenceSearchBarPreview: React.FC<{
  searchEngine: SearchEngineOption;
  toolbarMode: ToolbarUiMode;
}> = ({ searchEngine, toolbarMode }) => {
  const meta = getSearchEngineMeta(searchEngine);
  return (
    <div
      className="w-full rounded-[10px] p-2.5 flex flex-col gap-1.5 transition-all duration-200"
      style={{ backgroundColor: 'var(--vish-surface-variant)' }}
    >
      <div className="flex items-center gap-1.5 h-9">
        <div
          className="w-[26px] h-[26px] rounded-[7px] flex items-center justify-center"
          style={{ backgroundColor: 'var(--vish-surface)' }}
          title={meta.label}
        >
          <SearchEngineIcon engine={searchEngine} size={15} />
        </div>
        <div
          className="flex-1 h-[30px] rounded-[15px] px-2.5 flex items-center justify-between"
          style={{ backgroundColor: 'var(--vish-surface)' }}
        >
          <span className="text-[11px]">Homepage</span>
          <VishIcon type="QR_SCAN" size={13} color="var(--vish-on-surface-variant)" />
        </div>
        <VishIcon type="GRABBER" size={15} color="var(--vish-on-surface-variant)" />
        {(toolbarMode === ToolbarUiMode.TOOLBAR_AT_TOP ||
          toolbarMode === ToolbarUiMode.TOOLBAR_AT_BOTTOM) && (
          <div className="flex items-center gap-2 ml-1">
            <VishIcon type="HOME" size={14} />
            <span className="w-[14px] h-[14px] rounded-[4px] border border-current flex items-center justify-center text-[8.5px] font-bold leading-none">1</span>
            <VishIcon type="MORE_VERT" size={14} />
          </div>
        )}
      </div>
      {toolbarMode === ToolbarUiMode.SANDWICH && (
        <div className="flex items-center justify-evenly h-7 opacity-85">
          <VishIcon type="BACK" size={14} />
          <VishIcon type="FORWARD" size={14} />
          <VishIcon type="HOME" size={14} />
          <span className="w-[14px] h-[14px] rounded-[4px] border border-current flex items-center justify-center text-[8.5px] font-bold leading-none">1</span>
          <VishIcon type="MORE_VERT" size={14} />
        </div>
      )}
      {toolbarMode === ToolbarUiMode.TWO_ROW_TOOLBAR && (
        <div className="flex items-center justify-evenly h-7 opacity-85">
          <VishIcon type="HOME" size={14} />
          <span className="w-[14px] h-[14px] rounded-[4px] border border-current flex items-center justify-center text-[8.5px] font-bold leading-none">1</span>
          <VishIcon type="MORE_VERT" size={14} />
        </div>
      )}
    </div>
  );
};

export const OmniboxOverlay: React.FC<{
  query: string;
  searchEngine: SearchEngineOption;
  suggestions: string[];
  onQueryChange: (q: string) => void;
  onSubmit: (q: string) => void;
  onDismiss: () => void;
  onSelectSearchEngine: (engine: SearchEngineOption) => void;
}> = ({
  query,
  searchEngine,
  suggestions,
  onQueryChange,
  onSubmit,
  onDismiss,
  onSelectSearchEngine,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [showEngineMenu, setShowEngineMenu] = useState(false);
  const meta = getSearchEngineMeta(searchEngine);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col vish-omnibox-in"
      style={{ backgroundColor: 'var(--vish-bg)' }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(query);
        }}
        className="h-[52px] px-2.5 flex items-center gap-2.5 border-b shrink-0"
        style={{ borderColor: 'var(--breeze-divider)' }}
      >
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowEngineMenu((v) => !v)}
            aria-label={`Search engine: ${meta.label}`}
            className="w-[32px] h-[32px] rounded-[8px] flex items-center justify-center cursor-pointer vish-chip"
            style={{ backgroundColor: 'var(--vish-surface-variant)' }}
          >
            <SearchEngineIcon engine={searchEngine} size={18} />
          </button>
          {showEngineMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowEngineMenu(false)} />
              <div
                className="absolute left-0 top-10 z-50 w-48 rounded-xl border py-1.5 shadow-xl vish-popover-in"
                style={{
                  backgroundColor: 'var(--vish-surface)',
                  borderColor: 'var(--vish-outline)',
                }}
              >
                {SEARCH_ENGINES.map((eng) => {
                  const active = eng.wire === searchEngine;
                  return (
                    <button
                      key={eng.wire}
                      type="button"
                      onClick={() => {
                        setShowEngineMenu(false);
                        onSelectSearchEngine(eng.wire);
                      }}
                      className="w-full px-3.5 py-2 text-left text-[14px] flex items-center gap-2.5 vish-row-interactive cursor-pointer"
                      style={{
                        color: active ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
                        fontWeight: active ? 600 : 400,
                      }}
                    >
                      <SearchEngineIcon engine={eng.wire} size={16} />
                      <span className="flex-1 truncate">{eng.label}</span>
                      {active && <VishIcon type="CHECK_CIRCLE" size={14} color="var(--vish-primary)" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search or enter URL"
          className="flex-1 bg-transparent outline-none text-[16px]"
          style={{ color: 'var(--vish-on-surface)' }}
        />

        {query && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
            aria-label="Clear"
          >
            <VishIcon type="CLOSE" size={16} />
          </button>
        )}
        <button
          type="submit"
          className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer vish-icon-btn"
          aria-label="Go"
        >
          <VishIcon type="FORWARD" size={18} />
        </button>
      </form>

      <div className="flex-1 overflow-y-auto vish-scroll" onClick={onDismiss}>
        <div onClick={(e) => e.stopPropagation()}>
          {suggestions.map((item) => (
            <div
              key={item}
              className="w-full px-4 py-3.5 flex items-center gap-4 cursor-pointer vish-row-interactive"
              onClick={() => onSubmit(item)}
            >
              <VishIcon type="SEARCH" size={16} color="var(--vish-on-surface-variant)" />
              <span className="flex-1 truncate text-[15px]">{item}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQueryChange(item);
                }}
                className="p-1.5 rounded-full cursor-pointer vish-icon-btn"
                aria-label="Fill query"
              >
                <VishIcon type="FILL_ARROW" size={16} color="var(--vish-on-surface-variant)" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const FindInPageBar: React.FC<{
  query: string;
  activeOrdinal: number;
  totalMatches: number;
  onQueryChange: (q: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}> = ({ query, activeOrdinal, totalMatches, onQueryChange, onPrev, onNext, onClose }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div
      className="w-full h-[48px] px-3.5 flex items-center border-t shrink-0 vish-sheet-up"
      style={{
        backgroundColor: 'var(--vish-surface)',
        borderColor: 'var(--breeze-divider)',
      }}
    >
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Find in page"
        className="flex-1 bg-transparent outline-none text-[15px]"
        style={{ color: 'var(--vish-on-surface)' }}
      />
      <span
        className="text-[13px] px-2.5 tabular-nums"
        style={{ color: 'var(--vish-on-surface-variant)' }}
      >
        {activeOrdinal}/{totalMatches}
      </span>
      <button type="button" onClick={onPrev} className="w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer vish-icon-btn">
        <VishIcon type="ARROW_UP" size={18} />
      </button>
      <button type="button" onClick={onNext} className="w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer vish-icon-btn">
        <VishIcon type="ARROW_DOWN" size={18} />
      </button>
      <button type="button" onClick={onClose} className="w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer vish-icon-btn">
        <VishIcon type="CLOSE" size={16} />
      </button>
    </div>
  );
};
