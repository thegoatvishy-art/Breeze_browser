import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { VishSwitch } from '../components/BrowserChrome';
import { ModalDialog } from '../components/BrowserSheets';
import { VishIcon, VishIconType } from '../components/VishIcon';
import {
  BrowserRoute,
  formatShortcutCombo,
  KEYBOARD_SHORTCUT_ACTIONS,
  KeyboardShortcutMapping,
  TOOLBAR_GESTURE_ACTIONS,
  ToolbarGestureMapping,
} from '../state/extraDataModels';
import {
  ALL_CONTEXT_MENU_ITEMS,
  ALL_MAIN_MENU_ITEMS,
  DEFAULT_CONTEXT_MENU_ORDER,
  DEFAULT_MAIN_MENU_ORDER,
  MATERIAL_COLOR_PALETTES,
  ORIENTATION_MODE_LABELS,
  ThemeMode,
  TOOLBAR_UI_MODE_LABELS,
  VishSettingsState,
} from '../state/settingsModels';
import {
  contextMenuItemIcon,
  contextMenuItemLabel,
  mainMenuItemIcon,
  mainMenuItemLabel,
  SettingsIconBadge,
  SettingsRow,
  SettingsScaffold,
  SettingsSection,
  SettingsToggleRow,
  ViaDotToggle,
} from './SettingsHelpers';

export const SettingsCustomizationHubScreen: React.FC<{
  settings: VishSettingsState;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onNavigate: (r: BrowserRoute) => void;
  onBack: () => void;
}> = ({ settings, onUpdate, onNavigate, onBack }) => {
  const [showFont, setShowFont] = useState(false);
  const [scale, setScale] = useState(settings.fontScalePercent);
  const [ff, setFf] = useState(settings.fontFamily);

  const fontCss = (name: string) =>
    name === 'Serif'
      ? 'Georgia, serif'
      : name === 'Monospace'
        ? 'ui-monospace, monospace'
        : name === 'Sans-serif'
          ? 'Arial, Helvetica, sans-serif'
          : 'system-ui, sans-serif';

  const isDarkPreview =
    settings.themeMode === ThemeMode.DARK
      ? true
      : settings.themeMode === ThemeMode.LIGHT
        ? false
        : window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;

  const activePaletteMeta =
    MATERIAL_COLOR_PALETTES.find((p) => p.id === settings.colorPalette) ??
    MATERIAL_COLOR_PALETTES[0];

  return (
    <SettingsScaffold title="Customization" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        {/* DYNAMIC COLOUR & PALETTE */}
        <SettingsSection label="Colour & Theme">
          <SettingsToggleRow
            icon="PALETTE"
            title="Dynamic colour UI"
            subtitle={
              settings.dynamicColorEnabled
                ? `Tinting surfaces with ${activePaletteMeta.label} Material tones`
                : 'Using clean neutral surfaces with accent highlights'
            }
            checked={settings.dynamicColorEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, dynamicColorEnabled: v }))}
          />
          <div className="px-4 py-3.5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-[15px] font-medium leading-snug">
                  Material colour palette
                </div>
                <div
                  className="text-[12.5px] leading-snug mt-0.5"
                  style={{ color: 'var(--vish-on-surface-variant)' }}
                >
                  Choose one of 6 curated Material palettes
                </div>
              </div>
              <span
                className="text-[12.5px] font-semibold"
                style={{ color: 'var(--vish-primary)' }}
              >
                {activePaletteMeta.label}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {MATERIAL_COLOR_PALETTES.map((palette) => {
                const selected = settings.colorPalette === palette.id;
                const primary = isDarkPreview ? palette.primaryDark : palette.primaryLight;
                const container = isDarkPreview ? palette.containerDark : palette.containerLight;
                const surface = isDarkPreview ? palette.surfaceDark : palette.surfaceLight;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    aria-label={`${palette.label} palette`}
                    aria-pressed={selected}
                    onClick={() =>
                      onUpdate((s) => ({
                        ...s,
                        colorPalette: palette.id,
                      }))
                    }
                    className="flex flex-col items-center gap-1.5 py-2.5 px-1.5 rounded-[18px] border cursor-pointer transition-all active:scale-95"
                    style={{
                      backgroundColor: selected
                        ? 'var(--vish-primary-soft)'
                        : 'var(--breeze-subtle-fill)',
                      borderColor: selected
                        ? 'var(--vish-primary)'
                        : 'transparent',
                    }}
                  >
                    <span
                      className="relative w-12 h-12 rounded-full overflow-hidden shadow-sm border flex items-center justify-center"
                      style={{
                        borderColor: selected ? primary : 'var(--breeze-divider)',
                      }}
                    >
                      {/* Split Material You 3-tone swatch */}
                      <span
                        className="absolute inset-x-0 top-0 h-1/2"
                        style={{ backgroundColor: primary }}
                      />
                      <span
                        className="absolute left-0 bottom-0 w-1/2 h-1/2"
                        style={{ backgroundColor: container }}
                      />
                      <span
                        className="absolute right-0 bottom-0 w-1/2 h-1/2"
                        style={{ backgroundColor: surface }}
                      />
                      {selected && (
                        <span
                          className="relative z-10 w-6 h-6 rounded-full flex items-center justify-center shadow"
                          style={{
                            backgroundColor: isDarkPreview ? '#121216' : '#ffffff',
                          }}
                        >
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M3.2 8.2L6.5 11.5L12.8 4.8"
                              stroke={primary}
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      )}
                    </span>
                    <span
                      className="text-[11.5px] font-medium truncate max-w-full"
                      style={{
                        color: selected
                          ? 'var(--vish-primary)'
                          : 'var(--vish-on-surface)',
                      }}
                    >
                      {palette.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </SettingsSection>

        {/* TYPOGRAPHY & READING */}
        <SettingsSection label="Typography & Reading">
          <SettingsRow
            icon="TEXT_SIZE"
            title="Font"
            subtitle={`${settings.fontFamily} · ${settings.fontScalePercent}%`}
            showChevron
            onClick={() => {
              setScale(settings.fontScalePercent);
              setFf(settings.fontFamily);
              setShowFont(true);
            }}
          />
          <SettingsRow
            icon="BOOKMARKS"
            title="Reader mode"
            subtitle={`Font size ${settings.readerModeFontSize}px`}
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_READER_MODE)}
          />
        </SettingsSection>

        {/* LAYOUT & MENUS */}
        <SettingsSection label="Layout & Menus">
          <SettingsRow
            icon="HOME"
            title="Homepage"
            subtitle="Logo, search bar, background, shortcuts & favorites"
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_HOMEPAGE)}
          />
          <SettingsRow
            icon="TOOLBARS"
            title="Toolbar menu"
            subtitle={`${TOOLBAR_UI_MODE_LABELS[settings.toolbarUiMode]} · ${ORIENTATION_MODE_LABELS[settings.orientationMode]}`}
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_TOOLBARS)}
          />
          <SettingsRow
            icon="TAB"
            title="Tab settings"
            subtitle={`${settings.tabViewMode === 'grid' ? 'Grid view' : 'List view'} · Pins, groups, swipe & archive`}
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_TABS)}
          />
          <SettingsRow
            icon="MORE_VERT"
            title="Main menu customization"
            subtitle="Tap or reorder main menu items"
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_CUSTOMIZE_MENU)}
          />
          <SettingsRow
            icon="CUSTOMIZE"
            title="Context menu"
            subtitle="Website element long-press menu"
            showChevron
            onClick={() => onNavigate(BrowserRoute.SETTINGS_CONTEXT_MENU)}
          />
        </SettingsSection>
      </div>

      {showFont && (
        <ModalDialog
          title="Font"
          onDismiss={() => setShowFont(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowFont(false)}
                className="px-4 py-2 rounded-full text-[13.5px] font-medium cursor-pointer breeze-hover"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdate((s) => ({ ...s, fontFamily: ff, fontScalePercent: scale }));
                  setShowFont(false);
                }}
                className="px-4 py-2 rounded-full text-[13.5px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--vish-primary)', color: 'var(--vish-on-primary)' }}
              >
                Save
              </button>
            </>
          }
        >
          <div
            className="p-3.5 rounded-2xl mb-4 border"
            style={{
              backgroundColor: 'var(--vish-surface-variant)',
              borderColor: 'var(--breeze-border)',
            }}
          >
            <div className="text-[10.5px] font-semibold tracking-wider uppercase mb-1" style={{ color: 'var(--vish-primary)' }}>
              Live preview
            </div>
            <div
              style={{
                fontFamily: fontCss(ff),
                fontSize: `${Math.max(10, Math.min(26, 15 * (scale / 100)))}px`,
              }}
            >
              The quick brown fox jumps over the lazy dog.
            </div>
          </div>
          <div className="flex items-center justify-between mb-1.5 text-[13.5px] font-medium">
            <span>Text size</span>
            <span className="tabular-nums" style={{ color: 'var(--vish-primary)' }}>{scale}%</span>
          </div>
          <input
            type="range"
            min={50}
            max={200}
            step={10}
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
            className="w-full mb-4"
          />
          <div className="flex flex-col gap-1">
            {['System', 'Sans-serif', 'Serif', 'Monospace'].map((name) => (
              <label
                key={name}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer vish-row-interactive"
              >
                <input type="radio" checked={ff === name} onChange={() => setFf(name)} />
                <span style={{ fontFamily: fontCss(name) }}>{name}</span>
              </label>
            ))}
          </div>
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

interface DragOverlayState {
  id: string;
  width: number;
  height: number;
  x: number;
  y: number;
  tilt: number;
  dropping: boolean;
  grabPulseKey: number;
}

export const CustomizeMainMenuScreen: React.FC<{
  activeOrder: string[];
  onSaveOrder: (order: string[]) => void;
  onResetOrder: () => void;
  onBack: () => void;
}> = ({ activeOrder, onSaveOrder, onResetOrder, onBack }) => {
  const [active, setActive] = useState<string[]>(
    activeOrder.length > 0 ? activeOrder : DEFAULT_MAIN_MENU_ORDER
  );
  const activeRef = useRef(active);
  activeRef.current = active;

  const onSaveOrderRef = useRef(onSaveOrder);
  onSaveOrderRef.current = onSaveOrder;

  const inactive = ALL_MAIN_MENU_ITEMS.filter((id) => !active.includes(id));

  const gridRef = useRef<HTMLDivElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const dropTimerRef = useRef<number | null>(null);
  const rectsRef = useRef<DOMRect[]>([]);
  const lastMoveRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const sessionRef = useRef<{
    pointerId: number;
    idx: number;
    id: string;
    startX: number;
    startY: number;
    grabOffsetX: number;
    grabOffsetY: number;
    dragging: boolean;
    hoverIdx: number;
    tileW: number;
    tileH: number;
  } | null>(null);

  const [pressingIdx, setPressingIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [overlay, setOverlay] = useState<DragOverlayState | null>(null);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [skipTransition, setSkipTransition] = useState(false);

  const clearTimers = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (dropTimerRef.current !== null) {
      window.clearTimeout(dropTimerRef.current);
      dropTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const findNearestSlot = (centerX: number, centerY: number, fallbackIdx: number): number => {
    const rects = rectsRef.current;
    if (rects.length === 0) return fallbackIdx;

    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (centerX >= r.left && centerX <= r.right && centerY >= r.top && centerY <= r.bottom) {
        return i;
      }
    }

    let bestIdx = fallbackIdx;
    let bestDist = Infinity;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const d = (centerX - cx) ** 2 + (centerY - cy) ** 2;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const cleanupWindowListenersRef = useRef<(() => void) | null>(null);

  const startSession = (e: React.PointerEvent<HTMLButtonElement>, idx: number, id: string) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (overlay?.dropping) return;

    cleanupWindowListenersRef.current?.();
    clearTimers();

    const tileRect = e.currentTarget.getBoundingClientRect();
    const session = {
      pointerId: e.pointerId,
      idx,
      id,
      startX: e.clientX,
      startY: e.clientY,
      grabOffsetX: e.clientX - tileRect.left,
      grabOffsetY: e.clientY - tileRect.top,
      dragging: false,
      hoverIdx: idx,
      tileW: tileRect.width,
      tileH: tileRect.height,
    };
    sessionRef.current = session;
    setPressingIdx(idx);

    const activateDrag = () => {
      const cur = sessionRef.current;
      if (!cur || cur.dragging) return;
      if (!gridRef.current) return;

      rectsRef.current = Array.from(gridRef.current.children).map((el) =>
        el.getBoundingClientRect()
      );
      const r = rectsRef.current[cur.idx] ?? tileRect;
      cur.dragging = true;
      cur.tileW = r.width;
      cur.tileH = r.height;
      cur.grabOffsetX = cur.startX - r.left;
      cur.grabOffsetY = cur.startY - r.top;

      lastMoveRef.current = { x: cur.startX, y: cur.startY, t: performance.now() };
      setPressingIdx(null);
      setDragIdx(cur.idx);
      setHoverIdx(cur.idx);
      setOverlay({
        id: cur.id,
        width: r.width,
        height: r.height,
        x: r.left,
        y: r.top,
        tilt: 0,
        dropping: false,
        grabPulseKey: Date.now(),
      });

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(14);
        } catch {
          // Ignore vibrate restrictions
        }
      }
    };

    holdTimerRef.current = window.setTimeout(activateDrag, 180);

    const onWinPointerMove = (ev: PointerEvent) => {
      const cur = sessionRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;

      const dx = ev.clientX - cur.startX;
      const dy = ev.clientY - cur.startY;

      if (!cur.dragging) {
        // Mouse quick-drag immediately activates drag after 6px; touch waits for hold or cancels if scrolling
        if (ev.pointerType === 'mouse' && Math.hypot(dx, dy) > 6) {
          if (holdTimerRef.current !== null) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          activateDrag();
        } else if (ev.pointerType !== 'mouse' && Math.hypot(dx, dy) > 10) {
          // Cancel hold if finger drifts before hold finishes
          if (holdTimerRef.current !== null) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          finishSession(false);
          return;
        } else {
          return;
        }
      }

      ev.preventDefault();

      const now = performance.now();
      let tilt = 0;
      if (lastMoveRef.current) {
        const dt = Math.max(8, now - lastMoveRef.current.t);
        const vx = (ev.clientX - lastMoveRef.current.x) / dt;
        tilt = Math.max(-7, Math.min(7, vx * 10));
      }
      lastMoveRef.current = { x: ev.clientX, y: ev.clientY, t: now };

      const newX = ev.clientX - cur.grabOffsetX;
      const newY = ev.clientY - cur.grabOffsetY;
      const centerX = newX + cur.tileW / 2;
      const centerY = newY + cur.tileH / 2;

      setOverlay((prev) =>
        prev ? { ...prev, x: newX, y: newY, tilt } : prev
      );

      const nearest = findNearestSlot(centerX, centerY, cur.hoverIdx);
      if (nearest !== cur.hoverIdx) {
        cur.hoverIdx = nearest;
        setHoverIdx(nearest);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(6);
          } catch {
            // Ignore
          }
        }
      }
    };

    const onWinTouchMove = (ev: TouchEvent) => {
      if (sessionRef.current?.dragging) {
        ev.preventDefault();
      }
    };

    const finishSession = (commit: boolean) => {
      const cur = sessionRef.current;
      sessionRef.current = null;
      cleanupWindowListenersRef.current?.();
      cleanupWindowListenersRef.current = null;

      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }

      setPressingIdx(null);

      if (!cur) return;

      if (!cur.dragging) {
        if (!commit) return;
        // Quick tap removes item (except Settings & Customize menu)
        if (cur.id === 'settings' || cur.id === 'customize_menu') {
          setShakingId(cur.id);
          window.setTimeout(() => setShakingId((prev) => (prev === cur.id ? null : prev)), 280);
        } else {
          const next = activeRef.current.filter((x) => x !== cur.id);
          setActive(next);
          onSaveOrderRef.current(next);
        }
        return;
      }

      const from = cur.idx;
      const to = commit ? cur.hoverIdx : cur.idx;
      const targetRect = rectsRef.current[to] ?? rectsRef.current[from];

      if (targetRect) {
        setOverlay((prev) =>
          prev
            ? {
                ...prev,
                x: targetRect.left,
                y: targetRect.top,
                tilt: 0,
                dropping: true,
              }
            : null
        );
      }

      dropTimerRef.current = window.setTimeout(() => {
        setSkipTransition(true);
        if (commit && from !== to) {
          const next = [...activeRef.current];
          const [moved] = next.splice(from, 1);
          next.splice(to, 0, moved);
          setActive(next);
          onSaveOrderRef.current(next);
        }
        setDragIdx(null);
        setHoverIdx(null);
        setOverlay(null);
        requestAnimationFrame(() => setSkipTransition(false));
      }, 190);
    };

    const onWinPointerUp = (ev: PointerEvent) => {
      if (!sessionRef.current || ev.pointerId !== sessionRef.current.pointerId) return;
      finishSession(true);
    };

    const onWinPointerCancel = (ev: PointerEvent) => {
      if (!sessionRef.current || ev.pointerId !== sessionRef.current.pointerId) return;
      finishSession(true);
    };

    window.addEventListener('pointermove', onWinPointerMove, { passive: false });
    window.addEventListener('pointerup', onWinPointerUp);
    window.addEventListener('pointercancel', onWinPointerCancel);
    window.addEventListener('touchmove', onWinTouchMove, { passive: false });

    cleanupWindowListenersRef.current = () => {
      window.removeEventListener('pointermove', onWinPointerMove);
      window.removeEventListener('pointerup', onWinPointerUp);
      window.removeEventListener('pointercancel', onWinPointerCancel);
      window.removeEventListener('touchmove', onWinTouchMove);
    };
  };

  useEffect(() => {
    return () => {
      cleanupWindowListenersRef.current?.();
      cleanupWindowListenersRef.current = null;
    };
  }, []);

  const getSiblingShift = (idx: number): { x: number; y: number } => {
    if (dragIdx === null || hoverIdx === null || idx === dragIdx) {
      return { x: 0, y: 0 };
    }
    const rects = rectsRef.current;
    if (!rects[idx]) return { x: 0, y: 0 };

    let shiftToIdx = idx;
    if (dragIdx < hoverIdx && idx > dragIdx && idx <= hoverIdx) {
      shiftToIdx = idx - 1;
    } else if (dragIdx > hoverIdx && idx >= hoverIdx && idx < dragIdx) {
      shiftToIdx = idx + 1;
    }
    if (shiftToIdx === idx || !rects[shiftToIdx]) return { x: 0, y: 0 };
    return {
      x: rects[shiftToIdx].left - rects[idx].left,
      y: rects[shiftToIdx].top - rects[idx].top,
    };
  };

  const ghostRect = dragIdx !== null && hoverIdx !== null ? rectsRef.current[hoverIdx] : null;
  const homeRect = dragIdx !== null ? rectsRef.current[dragIdx] : null;
  const ghostShift =
    ghostRect && homeRect
      ? { x: ghostRect.left - homeRect.left, y: ghostRect.top - homeRect.top }
      : { x: 0, y: 0 };

  return (
    <SettingsScaffold
      title="Customize menu"
      onBack={() => {
        onSaveOrder(active);
        onBack();
      }}
      trailing={
        <button
          type="button"
          onClick={() => {
            setActive([...DEFAULT_MAIN_MENU_ORDER]);
            onResetOrder();
          }}
          className="px-3 py-2 text-[13px] font-semibold cursor-pointer"
          style={{ color: 'var(--vish-danger-text)' }}
        >
          RESET
        </button>
      }
    >
      <div
        className="flex-1 overflow-y-auto vish-scroll px-2.5 py-3"
        style={{ touchAction: dragIdx !== null ? 'none' : 'pan-y' }}
      >
        <div
          className="text-center text-[13px] mb-4 px-4"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          Tap to remove · Hold &amp; drag to reorder
        </div>

        <div
          ref={gridRef}
          className="grid grid-cols-5 gap-y-2 relative"
          style={{
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
          }}
        >
          {active.map((id, idx) => {
            const isDraggedHome = dragIdx === idx;
            const isPressing = pressingIdx === idx;
            const isShaking = shakingId === id;
            const shift = isDraggedHome ? ghostShift : getSiblingShift(idx);

            return (
              <button
                key={id}
                type="button"
                onPointerDown={(e) => startSession(e, idx, id)}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative flex flex-col items-center justify-start px-1.5 py-2.5 rounded-xl cursor-grab active:cursor-grabbing ${
                  isShaking ? 'vish-shake' : ''
                }`}
                style={{
                  touchAction: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                  transform: isDraggedHome
                    ? `translate3d(${shift.x}px, ${shift.y}px, 0) scale(0.96)`
                    : isPressing
                      ? 'scale(0.9)'
                      : `translate3d(${shift.x}px, ${shift.y}px, 0)`,
                  transition: skipTransition
                    ? 'none'
                    : isPressing
                      ? 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1), background-color 140ms ease'
                      : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease',
                  backgroundColor: isDraggedHome
                    ? 'var(--breeze-accent-tint)'
                    : isPressing
                      ? 'var(--vish-primary-soft)'
                      : 'transparent',
                  border: isDraggedHome
                    ? '1.5px dashed var(--breeze-accent-border)'
                    : '1.5px solid transparent',
                }}
              >
                {/* Immediate finger press / hold-progress ripple ring */}
                {isPressing && (
                  <span
                    className="vish-hold-ring absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: 58,
                      height: 58,
                      border: '2px solid var(--vish-primary)',
                      backgroundColor: 'var(--vish-primary-soft)',
                    }}
                  />
                )}

                <span
                  className="flex flex-col items-center pointer-events-none"
                  style={{ opacity: isDraggedHome ? 0 : 1 }}
                >
                  <VishIcon
                    type={mainMenuItemIcon(id)}
                    size={22}
                    color={isPressing ? 'var(--vish-primary)' : 'var(--vish-on-surface)'}
                  />
                  <span
                    className="mt-1.5 text-[11px] leading-[13px] text-center line-clamp-2"
                    style={{ color: 'var(--vish-on-surface-variant)' }}
                  >
                    {mainMenuItemLabel(id)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="text-center text-[13px] mt-7 mb-3"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          Tap to add item
        </div>
        <div className="grid grid-cols-5 gap-y-2 pb-6">
          {inactive.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                const next = [...active, id];
                setActive(next);
                onSaveOrder(next);
              }}
              className="flex flex-col items-center px-1.5 py-2.5 rounded-xl cursor-pointer vish-icon-btn opacity-80 hover:opacity-100"
            >
              <VishIcon type={mainMenuItemIcon(id)} size={22} />
              <span
                className="mt-1.5 text-[11px] leading-[13px] text-center line-clamp-2"
                style={{ color: 'var(--vish-on-surface-variant)' }}
              >
                {mainMenuItemLabel(id)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Floating dragged icon rendered into document.body so parent transforms never offset coordinates */}
      {overlay &&
        createPortal(
          <div
            className="fixed left-0 top-0 pointer-events-none flex flex-col items-center justify-start px-1.5 py-2.5 rounded-2xl"
            style={{
              zIndex: 9999,
              width: overlay.width,
              height: overlay.height,
              transform: `translate3d(${overlay.x}px, ${overlay.y}px, 0) scale(${
                overlay.dropping ? 1 : 1.14
              }) rotate(${overlay.tilt}deg)`,
              transition: overlay.dropping
                ? 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1), background-color 190ms ease, box-shadow 190ms ease'
                : 'box-shadow 160ms ease, background-color 160ms ease',
              backgroundColor: overlay.dropping
                ? 'var(--breeze-card)'
                : 'var(--breeze-modal)',
              boxShadow: overlay.dropping
                ? '0 2px 8px rgba(0, 0, 0, 0.25), 0 0 0 1px var(--breeze-border)'
                : '0 14px 32px rgba(0, 0, 0, 0.45), 0 0 0 1.5px var(--vish-primary)',
              willChange: 'transform',
            }}
          >
            {/* Subtle expanding grab halo when finger first picks up the icon */}
            {!overlay.dropping && (
              <span
                key={overlay.grabPulseKey}
                className="vish-drag-halo absolute left-1/2 top-1/2 rounded-full"
                style={{
                  width: 68,
                  height: 68,
                  border: '2px solid var(--vish-primary)',
                  backgroundColor: 'var(--vish-primary-soft)',
                }}
              />
            )}
            <VishIcon
              type={mainMenuItemIcon(overlay.id)}
              size={22}
              color="var(--vish-primary)"
            />
            <span
              className="mt-1.5 text-[11px] leading-[13px] text-center line-clamp-2"
              style={{ color: 'var(--vish-on-surface)' }}
            >
              {mainMenuItemLabel(overlay.id)}
            </span>
          </div>,
          document.body
        )}
    </SettingsScaffold>
  );
};

export const SettingsContextMenuScreen: React.FC<{
  order: string[];
  onSaveOrder: (order: string[]) => void;
  onResetOrder: () => void;
  onBack: () => void;
}> = ({ order, onSaveOrder, onResetOrder, onBack }) => {
  const [enabled, setEnabled] = useState<string[]>(order);

  const toggleItem = (id: string) => {
    const isOn = enabled.includes(id);
    const next = isOn
      ? enabled.filter((x) => x !== id)
      : ALL_CONTEXT_MENU_ITEMS.filter((k) => k === id || enabled.includes(k));
    setEnabled(next);
    onSaveOrder(next);
  };

  return (
    <SettingsScaffold
      title="Customize context menu"
      onBack={onBack}
      trailing={
        <button
          type="button"
          onClick={() => {
            setEnabled([...DEFAULT_CONTEXT_MENU_ORDER]);
            onResetOrder();
          }}
          className="px-3 py-2 text-[13px] font-semibold cursor-pointer"
          style={{ color: 'var(--vish-danger-text)' }}
        >
          RESET
        </button>
      }
    >
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2">
        <SettingsSection label="Menu items">
          {ALL_CONTEXT_MENU_ITEMS.map((id) => {
            const checked = enabled.includes(id);
            return (
              <div
                key={id}
                onClick={() => toggleItem(id)}
                className="w-full px-4 py-3 flex items-center gap-3.5 vish-row-interactive cursor-pointer"
              >
                <SettingsIconBadge icon={contextMenuItemIcon(id)} size={18} active={checked} />
                <span
                  className="flex-1 text-[15px] font-medium"
                  style={{
                    color: checked ? 'var(--vish-on-surface)' : 'var(--vish-on-surface-variant)',
                  }}
                >
                  {contextMenuItemLabel(id)}
                </span>
                <ViaDotToggle
                  checked={checked}
                  onChange={() => toggleItem(id)}
                  ariaLabel={contextMenuItemLabel(id)}
                />
              </div>
            );
          })}
        </SettingsSection>
      </div>
    </SettingsScaffold>
  );
};

export const SettingsReaderModeScreen: React.FC<{
  settings: VishSettingsState;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({ settings, onUpdate, onBack }) => (
  <SettingsScaffold title="Reader mode" onBack={onBack}>
    <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
      <SettingsSection label="Typography">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <SettingsIconBadge icon="TEXT_SIZE" />
              <div>
                <div className="text-[15px] font-medium">Reader font size</div>
                <div className="text-[12.5px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
                  Adjust text scale for distraction-free articles
                </div>
              </div>
            </div>
            <span className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--vish-primary)' }}>
              {settings.readerModeFontSize}px
            </span>
          </div>
          <input
            type="range"
            min={13}
            max={26}
            value={settings.readerModeFontSize}
            onChange={(e) => onUpdate((s) => ({ ...s, readerModeFontSize: Number(e.target.value) }))}
            className="w-full"
          />
        </div>
        <div className="px-4 py-4">
          <div
            className="text-[11px] font-semibold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--vish-primary)' }}
          >
            Preview
          </div>
          <p
            className="leading-relaxed"
            style={{
              fontSize: `${settings.readerModeFontSize}px`,
              color: 'var(--vish-on-surface)',
            }}
          >
            Clean typography makes long-form articles effortless to read on any screen size.
          </p>
        </div>
      </SettingsSection>
    </div>
  </SettingsScaffold>
);

export const SettingsGesturesScreen: React.FC<{
  settings: VishSettingsState;
  mappings: ToolbarGestureMapping[];
  shortcutCount: number;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onUpdateMapping: (buttonId: string, longPress?: string, swipe?: string) => void;
  onResetMappings: () => void;
  onOpenShortcuts: () => void;
  onBack: () => void;
}> = ({
  settings,
  mappings,
  shortcutCount,
  onUpdate,
  onUpdateMapping,
  onResetMappings,
  onOpenShortcuts,
  onBack,
}) => {
  const [editing, setEditing] = useState<{ buttonId: string; kind: 'long' | 'swipe' } | null>(null);
  const buttons: Array<[string, import('../components/VishIcon').VishIconType]> = [
    ['back', 'BACK'],
    ['forward', 'FORWARD'],
    ['home', 'HOME'],
    ['tabs', 'BOOKMARKS'],
    ['menu', 'MENU'],
  ];

  const actionLabel = (id: string) =>
    TOOLBAR_GESTURE_ACTIONS.find(([k]) => k === id)?.[1] ?? 'None';

  return (
    <SettingsScaffold
      title="Gestures"
      onBack={onBack}
      trailing={
        <button
          type="button"
          onClick={onResetMappings}
          className="px-3 py-2 text-[13px] font-semibold cursor-pointer"
          style={{ color: 'var(--vish-danger-text)' }}
        >
          RESET
        </button>
      }
    >
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsSection label="Controls">
          <SettingsToggleRow
            icon="BACK"
            title="Back/Forward gesture"
            subtitle="Swipe left/right on search pill to navigate history"
            checked={settings.backForwardGestureEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, backForwardGestureEnabled: v }))}
          />
          <SettingsToggleRow
            icon="VOLUME_OFF"
            title="Use volume keys to scroll"
            subtitle="Press Volume Up/Down to scroll webpage"
            checked={settings.volumeKeysScroll}
            onChange={(v) => onUpdate((s) => ({ ...s, volumeKeysScroll: v }))}
          />
          <SettingsToggleRow
            icon="VIDEO"
            title="Video player gestures"
            subtitle="Enable touch seek/brightness controls when supported"
            checked={settings.videoPlayerGesturesEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, videoPlayerGesturesEnabled: v }))}
          />
          <SettingsToggleRow
            icon="KEYBOARD"
            title="Keyboard shortcuts"
            subtitle="Enable hardware keyboard shortcuts"
            checked={settings.keyboardShortcutsEnabled}
            onChange={(v) => onUpdate((s) => ({ ...s, keyboardShortcutsEnabled: v }))}
          />
          <SettingsRow
            icon="SETTINGS"
            title="Configure keyboard shortcuts"
            subtitle={`${shortcutCount} shortcut(s) assigned · Tap to edit or capture`}
            showChevron
            onClick={onOpenShortcuts}
          />
        </SettingsSection>

        <SettingsSection label="Toolbar gestures">
          <div className="px-4 pt-3.5 pb-1 text-[12px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
            Swipe left/right across the bottom bar to switch tabs, or tap any button below to customize.
          </div>
          <div className="px-3 pb-3.5 pt-2 flex justify-evenly">
            {buttons.map(([id, icon]) => {
              const m = mappings.find((x) => x.buttonId === id) ?? {
                buttonId: id,
                longPressAction: 'none',
                swipeAction: 'none',
              };
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEditing({ buttonId: id, kind: 'swipe' })}
                  className="flex flex-col items-center px-2 py-2 rounded-2xl cursor-pointer vish-icon-btn"
                >
                  <SettingsIconBadge icon={icon} size={18} />
                  <span className="text-[11.5px] font-medium mt-1.5 capitalize">{id}</span>
                  <span className="text-[9.5px] truncate max-w-[60px]" style={{ color: 'var(--vish-primary)' }}>
                    {actionLabel(m.swipeAction)}
                  </span>
                  <span className="text-[8.5px] truncate max-w-[60px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
                    Hold: {actionLabel(m.longPressAction)}
                  </span>
                </button>
              );
            })}
          </div>
        </SettingsSection>
      </div>

      {editing && (
        <ModalDialog
          title={
            <div className="flex flex-col gap-2">
              <span className="capitalize">{editing.buttonId} button gesture</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditing({ ...editing, kind: 'swipe' })}
                  className="px-2.5 py-1 rounded-lg text-[12px] cursor-pointer vish-chip"
                  style={{
                    backgroundColor:
                      editing.kind === 'swipe' ? 'var(--vish-primary-soft)' : 'var(--vish-surface-variant)',
                    color: editing.kind === 'swipe' ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)',
                  }}
                >
                  Swipe
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ ...editing, kind: 'long' })}
                  className="px-2.5 py-1 rounded-lg text-[12px] cursor-pointer vish-chip"
                  style={{
                    backgroundColor:
                      editing.kind === 'long' ? 'var(--vish-primary-soft)' : 'var(--vish-surface-variant)',
                    color: editing.kind === 'long' ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)',
                  }}
                >
                  Long press
                </button>
              </div>
            </div>
          }
          onDismiss={() => setEditing(null)}
        >
          {TOOLBAR_GESTURE_ACTIONS.map(([actId, lbl]) => {
            const mapping = mappings.find((m) => m.buttonId === editing.buttonId);
            const cur =
              editing.kind === 'swipe'
                ? (mapping?.swipeAction ?? 'none')
                : (mapping?.longPressAction ?? 'none');
            return (
              <label key={actId} className="flex items-center gap-3 py-2 px-1 rounded-lg cursor-pointer vish-row-interactive">
                <input
                  type="radio"
                  checked={cur === actId}
                  className="accent-[var(--vish-primary)]"
                  onChange={() => {
                    if (editing.kind === 'swipe') onUpdateMapping(editing.buttonId, undefined, actId);
                    else onUpdateMapping(editing.buttonId, actId, undefined);
                    setEditing(null);
                  }}
                />
                <span>{lbl}</span>
              </label>
            );
          })}
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

export const SettingsKeyboardShortcutsScreen: React.FC<{
  shortcuts: KeyboardShortcutMapping[];
  onSetShortcut: (m: KeyboardShortcutMapping, replace: boolean) => string | null;
  onRemoveShortcut: (actionId: string) => void;
  onResetShortcuts: () => void;
  onBack: () => void;
}> = ({ shortcuts, onSetShortcut, onRemoveShortcut, onResetShortcuts, onBack }) => {
  const [editing, setEditing] = useState<[string, string] | null>(null);
  const [ctrl, setCtrl] = useState(true);
  const [alt, setAlt] = useState(false);
  const [shift, setShift] = useState(false);
  const [key, setKey] = useState('t');
  const [conflict, setConflict] = useState<{ msg: string; pending: KeyboardShortcutMapping } | null>(null);

  const openEditor = (actionId: string, label: string) => {
    const existing = shortcuts.find((s) => s.actionId === actionId);
    setCtrl(existing?.ctrl ?? true);
    setAlt(existing?.alt ?? false);
    setShift(existing?.shift ?? false);
    setKey(existing?.key ?? 't');
    setEditing([actionId, label]);
  };

  return (
    <SettingsScaffold
      title="Keyboard shortcuts"
      onBack={onBack}
      trailing={
        <button
          type="button"
          onClick={onResetShortcuts}
          className="px-3 py-2 text-[13px] font-semibold cursor-pointer"
          style={{ color: 'var(--vish-danger-text)' }}
        >
          RESET
        </button>
      }
    >
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2">
        <SettingsSection label="Assigned shortcuts">
          {KEYBOARD_SHORTCUT_ACTIONS.map(([actionId, label]) => {
            const m = shortcuts.find((s) => s.actionId === actionId);
            return (
              <div
                key={actionId}
                onClick={() => openEditor(actionId, label)}
                className="px-4 py-3.5 flex items-center gap-3.5 cursor-pointer vish-row-interactive"
              >
                <SettingsIconBadge icon="KEYBOARD" size={18} active={Boolean(m)} />
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-medium">{label}</div>
                  <div
                    className="text-[12.5px] mt-0.5"
                    style={{ color: m ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)' }}
                  >
                    {m ? formatShortcutCombo(m) : 'Unassigned'}
                  </div>
                </div>
                {m && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveShortcut(actionId);
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer breeze-hover"
                    aria-label={`Remove ${label} shortcut`}
                  >
                    <VishIcon type="CLOSE" size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </SettingsSection>
      </div>

      {editing && (
        <ModalDialog
          title={`Assign: ${editing[1]}`}
          onDismiss={() => setEditing(null)}
          footer={
            <>
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  const m: KeyboardShortcutMapping = { actionId: editing[0], key, ctrl, alt, shift };
                  const conflictId = onSetShortcut(m, false);
                  if (conflictId) {
                    const name = KEYBOARD_SHORTCUT_ACTIONS.find(([k]) => k === conflictId)?.[1] ?? conflictId;
                    setConflict({ msg: `Already assigned to "${name}". Replace it?`, pending: m });
                  }
                  setEditing(null);
                }}
                className="px-3 py-1.5 font-medium cursor-pointer"
                style={{ color: 'var(--vish-primary)' }}
              >
                Save
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="font-medium" style={{ color: 'var(--vish-primary)' }}>
              Preview: {formatShortcutCombo({ actionId: editing[0], key, ctrl, alt, shift })}
            </div>
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={ctrl} onChange={(e) => setCtrl(e.target.checked)} /> Ctrl</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={alt} onChange={(e) => setAlt(e.target.checked)} /> Alt</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={shift} onChange={(e) => setShift(e.target.checked)} /> Shift</label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['t', 'w', 'r', 'l', 'f', 'h', 'b', 'j', 'n', 'd', ',', '/', 'ArrowLeft', 'ArrowRight', 'F5'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKey(k)}
                  className="px-2.5 py-1.5 rounded-md text-[12px] cursor-pointer"
                  style={{
                    backgroundColor: key === k ? 'var(--vish-primary-soft)' : 'var(--vish-surface-variant)',
                    color: key === k ? 'var(--vish-primary)' : 'var(--vish-on-surface)',
                  }}
                >
                  {k === 'ArrowLeft' ? '←' : k === 'ArrowRight' ? '→' : k.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </ModalDialog>
      )}

      {conflict && (
        <ModalDialog
          title="Shortcut conflict"
          onDismiss={() => setConflict(null)}
          footer={
            <>
              <button type="button" onClick={() => setConflict(null)} className="px-3 py-1.5 cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  onSetShortcut(conflict.pending, true);
                  setConflict(null);
                }}
                className="px-3 py-1.5 font-medium cursor-pointer"
                style={{ color: 'var(--vish-primary)' }}
              >
                Replace
              </button>
            </>
          }
        >
          {conflict.msg}
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};

export const SettingsBackupScreen: React.FC<{
  onBuildBackup: () => string;
  onImportBackup: (raw: string) => boolean;
  onShowStatus: (msg: string) => void;
  onBack: () => void;
}> = ({ onBuildBackup, onImportBackup, onShowStatus, onBack }) => {
  const handleExport = () => {
    const json = onBuildBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vish-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowStatus('Backup JSON exported');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onImportBackup(reader.result);
    };
    reader.readAsText(file);
  };

  return (
    <SettingsScaffold title="Backup / Restore" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2">
        <SettingsSection label="Portable JSON Backup">
          <SettingsRow
            icon="INFO"
            title="Backup format"
            subtitle="Includes bookmarks, settings, scripts & ad filters"
          />
          <SettingsRow
            icon="DOWNLOADS"
            title="Export data"
            subtitle="Save all Breeze Browser data as a JSON file"
            showChevron
            onClick={handleExport}
          />
          <label className="w-full px-4 py-3.5 flex items-center gap-3.5 cursor-pointer vish-row-interactive">
            <SettingsIconBadge icon="BOOKMARKS" />
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-medium">Import / Restore data</div>
              <div className="text-[12.5px] mt-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                Pick a Breeze Browser backup JSON file
              </div>
            </div>
            <VishIcon type="CHEVRON_RIGHT" size={18} color="var(--vish-on-surface-variant)" />
            <input type="file" accept="application/json,.json" onChange={handleImport} className="hidden" />
          </label>
        </SettingsSection>
      </div>
    </SettingsScaffold>
  );
};

const DataSaverRow: React.FC<{
  icon: VishIconType;
  title: string;
  subtitle: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ icon, title, subtitle, checked, onChange }) => (
  <SettingsToggleRow
    icon={icon}
    title={title}
    subtitle={subtitle}
    checked={checked}
    onChange={onChange}
  />
);

export const SettingsDataSaverScreen: React.FC<{
  settings: VishSettingsState;
  onUpdate: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onBack: () => void;
}> = ({ settings, onUpdate, onBack }) => (
  <SettingsScaffold title="Data Saver" onBack={onBack}>
    <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
      <SettingsSection label="Data Saver">
        <DataSaverRow
          icon="SPEED"
          title="Data Saver"
          subtitle="Blocks heavy content and asks sites for lighter pages to use less data"
          checked={settings.dataSaverEnabled}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverEnabled: v }))}
        />
        <DataSaverRow
          icon="METERED"
          title="Only on Metered Networks"
          subtitle="Data Saver only turns on for mobile data and for Wi-Fi networks set as metered"
          checked={settings.dataSaverOnlyMetered}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverOnlyMetered: v }))}
        />
      </SettingsSection>

      <SettingsSection label="Media">
        <DataSaverRow
          icon="IMAGE_OFF"
          title="Disable Images"
          subtitle="All images will not load"
          checked={settings.blockImages}
          onChange={(v) => onUpdate((s) => ({ ...s, blockImages: v }))}
        />
        <DataSaverRow
          icon="VIDEO_OFF"
          title="Block Video"
          subtitle="Videos will not load or play. Protected videos and some websites may still play"
          checked={settings.dataSaverBlockVideo}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverBlockVideo: v }))}
        />
        <DataSaverRow
          icon="PAUSE_BOX"
          title="Disable Autoplay"
          subtitle="Videos and media will not play automatically. May not work on all websites"
          checked={settings.dataSaverDisableAutoplay}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverDisableAutoplay: v }))}
        />
        <DataSaverRow
          icon="BAN"
          title="Block Media Preloading"
          subtitle="Videos and audio only download once you press play"
          checked={settings.dataSaverBlockMediaPreloading}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverBlockMediaPreloading: v }))}
        />
      </SettingsSection>

      <SettingsSection label="Page Loading">
        <DataSaverRow
          icon="TEXT_SIZE"
          title="Block Web Fonts"
          subtitle="Pages use system fonts instead of downloading their own. Icon fonts still load"
          checked={settings.dataSaverBlockWebFonts}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverBlockWebFonts: v }))}
        />
        <DataSaverRow
          icon="TOOLBARS"
          title="Block Third-Party Frames"
          subtitle="Skips embedded content from other websites, like ads and widgets. Captcha, sign-in and video player frames still load"
          checked={settings.dataSaverBlockThirdPartyFrames}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverBlockThirdPartyFrames: v }))}
        />
        <DataSaverRow
          icon="CODE"
          title="Block Scripts"
          subtitle="Stops pages from downloading JavaScript files. Saves a lot of data, but many sites will not work properly"
          checked={settings.dataSaverBlockScripts}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverBlockScripts: v }))}
        />
        <DataSaverRow
          icon="PALETTE"
          title="Block CSS"
          subtitle="Stops pages from downloading stylesheets. Pages will look plain and unstyled"
          checked={settings.dataSaverBlockCss}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverBlockCss: v }))}
        />
        <DataSaverRow
          icon="HISTORY"
          title="Reuse Saved Content"
          subtitle="Images and fonts you have already loaded are reused from storage to save data. Pull to refresh for the latest version"
          checked={settings.dataSaverReuseSavedContent}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverReuseSavedContent: v }))}
        />
        <DataSaverRow
          icon="SPEED"
          title="Request Lighter Pages"
          subtitle="Tells websites to send lighter pages and images when they support it"
          checked={settings.dataSaverRequestLighterPages}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverRequestLighterPages: v }))}
        />
      </SettingsSection>

      <SettingsSection label="Browser">
        <DataSaverRow
          icon="SEARCH_OFF"
          title="Disable Online Search Suggestions"
          subtitle="The address bar only suggests from your history and bookmarks instead of asking the search engine as you type"
          checked={settings.dataSaverDisableOnlineSuggestions}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverDisableOnlineSuggestions: v }))}
        />
        <DataSaverRow
          icon="GLOBE"
          title="Disable Favicons"
          subtitle="Site icons are not downloaded. Ones already saved still show"
          checked={settings.dataSaverDisableFavicons}
          onChange={(v) => onUpdate((s) => ({ ...s, dataSaverDisableFavicons: v }))}
        />
      </SettingsSection>
    </div>
  </SettingsScaffold>
);


