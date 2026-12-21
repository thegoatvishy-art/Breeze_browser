import React, { useCallback, useEffect, useRef, useState } from 'react';
import { VishIcon } from './VishIcon';

interface ElementPickerOverlayProps {
  viewportRef: React.RefObject<HTMLDivElement | null>;
  savedIframeRef: React.RefObject<HTMLIFrameElement | null>;
  isExternalFrame: boolean;
  host: string;
  isDarkTheme: boolean;
  isIncognito: boolean;
  onAddRule: (host: string, selector: string) => string;
  onRemoveRule: (id: string) => void;
  onClose: () => void;
}

interface SavedDisplay {
  el: HTMLElement;
  display: string;
}

interface RemovedRecord {
  el: HTMLElement;
  display: string;
  ruleId: string;
  selector: string;
}

function buildSelector(el: HTMLElement, root: HTMLElement | null): string {
  if (!el || !el.tagName) return 'element';
  if (el === root) return el.tagName.toLowerCase();
  if (el.id && /^[a-zA-Z][\w-]*$/.test(el.id)) {
    return `#${el.id}`;
  }
  const tag = el.tagName.toLowerCase();
  const safeClasses = Array.from(el.classList || [])
    .filter((c) => /^[a-zA-Z_][\w-]*$/.test(c) && !c.startsWith('vish-'))
    .slice(0, 2);
  if (safeClasses.length > 0) {
    return `${tag}.${safeClasses.join('.')}`;
  }
  const parent = el.parentElement;
  if (parent) {
    const sameTagSibs = Array.from(parent.children).filter((c) => c.tagName === el.tagName);
    if (sameTagSibs.length > 1) {
      const idx = sameTagSibs.indexOf(el) + 1;
      return `${tag}:nth-of-type(${idx})`;
    }
  }
  return tag;
}

function getEffectiveRoot(
  viewportRef: React.RefObject<HTMLDivElement | null>,
  savedIframeRef: React.RefObject<HTMLIFrameElement | null>
): { doc: Document; root: HTMLElement | null; iframe: HTMLIFrameElement | null } {
  const iframe = savedIframeRef.current;
  if (iframe) {
    try {
      const iDoc = iframe.contentDocument;
      if (iDoc?.body) {
        return { doc: iDoc, root: iDoc.body, iframe };
      }
    } catch {
      // cross-origin iframe
    }
  }
  const vp = viewportRef.current;
  if (vp) {
    const innerRoot = (vp.firstElementChild as HTMLElement | null) ?? vp;
    return { doc: document, root: innerRoot, iframe: null };
  }
  return { doc: document, root: null, iframe: null };
}

function findScrollTarget(
  doc: Document,
  root: HTMLElement | null,
  iframe: HTMLIFrameElement | null
): { kind: 'window'; win: Window } | { kind: 'el'; el: HTMLElement } {
  if (iframe?.contentWindow) {
    return { kind: 'window', win: iframe.contentWindow };
  }
  if (root) {
    if (root.scrollHeight > root.clientHeight + 4) {
      const cs = window.getComputedStyle(root);
      if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') {
        return { kind: 'el', el: root };
      }
    }
    const candidates = root.querySelectorAll<HTMLElement>('*');
    for (let i = 0; i < candidates.length; i += 1) {
      const c = candidates[i];
      if (c.scrollHeight > c.clientHeight + 4) {
        const cs = window.getComputedStyle(c);
        if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') {
          return { kind: 'el', el: c };
        }
      }
    }
  }
  return { kind: 'window', win: doc.defaultView || window };
}

function isPickerUI(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  return Boolean(
    target.closest('[data-breeze-picker-ui="true"]') ||
      target.closest('[data-breeze-chrome="true"]')
  );
}

export const ElementPickerOverlay: React.FC<ElementPickerOverlayProps> = ({
  viewportRef,
  savedIframeRef,
  isExternalFrame,
  host,
  isDarkTheme,
  isIncognito,
  onAddRule,
  onRemoveRule,
  onClose,
}) => {
  const [selectionRange, setSelectionRange] = useState<HTMLElement[]>([]);
  const [expandHistory, setExpandHistory] = useState<HTMLElement[][]>([]);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [scrollVal, setScrollVal] = useState(0);
  const [overlayRect, setOverlayRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    label: string;
    insideTop: boolean;
  } | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastUndoFn, setToastUndoFn] = useState<(() => void) | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const previewSavedRef = useRef<SavedDisplay[]>([]);

  const showToast = useCallback((msg: string, onUndo?: () => void) => {
    setToastMsg(msg);
    setToastUndoFn(onUndo ? () => onUndo : null);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(
      () => {
        setToastMsg(null);
        setToastUndoFn(null);
      },
      onUndo ? 4200 : 2200
    );
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Show honest hint when invoked on a cross-origin external webpage frame
  useEffect(() => {
    if (isExternalFrame) {
      showToast('Works on Home, Search, Reader & Saved pages (external frames are sandboxed)');
    }
  }, [isExternalFrame, showToast]);

  const resetPreview = useCallback(() => {
    if (previewSavedRef.current.length > 0) {
      previewSavedRef.current.forEach((item) => {
        item.el.style.display = item.display;
      });
      previewSavedRef.current = [];
    }
    setIsPreviewing(false);
  }, []);

  // Cleanup preview state if unmounted
  useEffect(() => {
    return () => {
      if (previewSavedRef.current.length > 0) {
        previewSavedRef.current.forEach((item) => {
          item.el.style.display = item.display;
        });
        previewSavedRef.current = [];
      }
    };
  }, []);

  const recomputeOverlay = useCallback(
    (els: HTMLElement[], previewing: boolean) => {
      if (previewing || els.length === 0) {
        setOverlayRect(null);
        return;
      }
      const { doc, root, iframe } = getEffectiveRoot(viewportRef, savedIframeRef);
      const iframeBox = iframe ? iframe.getBoundingClientRect() : { top: 0, left: 0 };

      let minTop = Infinity;
      let minLeft = Infinity;
      let maxBottom = -Infinity;
      let maxRight = -Infinity;

      els.forEach((el) => {
        if (!el || !doc.body.contains(el)) return;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        minTop = Math.min(minTop, r.top + iframeBox.top);
        minLeft = Math.min(minLeft, r.left + iframeBox.left);
        maxBottom = Math.max(maxBottom, r.bottom + iframeBox.top);
        maxRight = Math.max(maxRight, r.right + iframeBox.left);
      });

      if (minTop === Infinity) {
        setOverlayRect(null);
        return;
      }

      const top = Math.max(0, minTop);
      const left = Math.max(0, minLeft);
      const width = Math.max(0, Math.min(window.innerWidth - left, maxRight - left));
      const height = Math.max(0, Math.min(window.innerHeight - top, maxBottom - top));
      const dims = `${Math.round(maxRight - minLeft)}×${Math.round(maxBottom - minTop)}`;
      const label =
        els.length === 1
          ? `${buildSelector(els[0], root)} (${dims})`
          : `${els.length} elements selected (${dims})`;

      setOverlayRect({
        top,
        left,
        width,
        height,
        label,
        insideTop: top < 26,
      });
    },
    [viewportRef, savedIframeRef]
  );

  useEffect(() => {
    recomputeOverlay(selectionRange, isPreviewing);
  }, [selectionRange, isPreviewing, recomputeOverlay]);

  const syncSliderFromScroll = useCallback(() => {
    const { doc, root, iframe } = getEffectiveRoot(viewportRef, savedIframeRef);
    const target = findScrollTarget(doc, root, iframe);
    if (target.kind === 'el') {
      const max = Math.max(0, target.el.scrollHeight - target.el.clientHeight);
      setScrollVal(max > 0 ? Math.round((target.el.scrollTop / max) * 100) : 0);
    } else {
      const max = Math.max(
        0,
        target.win.document.documentElement.scrollHeight - target.win.innerHeight
      );
      setScrollVal(max > 0 ? Math.round((target.win.scrollY / max) * 100) : 0);
    }
  }, [viewportRef, savedIframeRef]);

  // Capture clicks inside the live page DOM or same-origin Saved Page iframe
  useEffect(() => {
    if (isExternalFrame) return;
    const { doc, root, iframe } = getEffectiveRoot(viewportRef, savedIframeRef);
    if (!root) return;

    const onCaptureClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || isPickerUI(target)) return;
      if (iframe === null && !root.contains(target)) return;
      if (target === doc.body || target === doc.documentElement) return;

      e.preventDefault();
      e.stopPropagation();

      resetPreview();
      setSelectionRange([target]);
      setExpandHistory([]);
    };

    const onScrollOrResize = () => {
      syncSliderFromScroll();
      recomputeOverlay(selectionRange, isPreviewing);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        resetPreview();
        onClose();
      }
    };

    doc.addEventListener('click', onCaptureClick, true);
    doc.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('keydown', onKeyDown);
    syncSliderFromScroll();

    return () => {
      doc.removeEventListener('click', onCaptureClick, true);
      doc.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    isExternalFrame,
    viewportRef,
    savedIframeRef,
    resetPreview,
    recomputeOverlay,
    syncSliderFromScroll,
    selectionRange,
    isPreviewing,
    onClose,
  ]);

  const handleExpand = () => {
    if (selectionRange.length === 0) return;
    resetPreview();

    const { doc, root } = getEffectiveRoot(viewportRef, savedIframeRef);
    const first = selectionRange[0];
    const last = selectionRange[selectionRange.length - 1];
    const parent = first.parentElement;
    if (!parent || !root) return;

    const siblings = Array.from(parent.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        !isPickerUI(child) &&
        child.tagName !== 'SCRIPT' &&
        child.tagName !== 'STYLE' &&
        (root.contains(child) || child === root)
    );

    const firstIdx = siblings.indexOf(first);
    const lastIdx = siblings.indexOf(last);

    let nextRange: HTMLElement[] | null = null;
    if (lastIdx >= 0 && lastIdx < siblings.length - 1) {
      nextRange = [...selectionRange, siblings[lastIdx + 1]];
    } else if (firstIdx > 0) {
      nextRange = [siblings[firstIdx - 1], ...selectionRange];
    } else if (
      parent !== doc.documentElement &&
      first !== root &&
      (root.contains(parent) || parent === root)
    ) {
      nextRange = [parent];
    }

    if (nextRange) {
      setExpandHistory((prev) => [...prev, selectionRange.slice()]);
      setSelectionRange(nextRange);
    }
  };

  const handleShrink = () => {
    if (expandHistory.length === 0) return;
    resetPreview();
    const prevRange = expandHistory[expandHistory.length - 1];
    setExpandHistory((prev) => prev.slice(0, -1));
    setSelectionRange(prevRange);
  };

  const handlePreview = () => {
    if (selectionRange.length === 0) return;
    if (!isPreviewing) {
      previewSavedRef.current = selectionRange.map((el) => {
        const saved = { el, display: el.style.display };
        el.style.display = 'none';
        return saved;
      });
      setIsPreviewing(true);
    } else {
      resetPreview();
    }
  };

  const handleCancel = () => {
    resetPreview();
    setSelectionRange([]);
    setExpandHistory([]);
    setOverlayRect(null);
    onClose();
  };

  const handleAdd = () => {
    if (selectionRange.length === 0) return;
    resetPreview();

    const { doc, root } = getEffectiveRoot(viewportRef, savedIframeRef);
    const targets = selectionRange.filter(
      (el) => el !== doc.body && el !== doc.documentElement && el !== root && el.parentNode
    );

    if (targets.length === 0) {
      showToast('Select an inner element to block');
      return;
    }

    const batch: RemovedRecord[] = targets.map((el) => {
      const selector = buildSelector(el, root);
      const display = el.style.display;
      el.style.display = 'none';
      const ruleId = onAddRule(host || '*', selector);
      return { el, display, ruleId, selector };
    });

    setSelectionRange([]);
    setExpandHistory([]);
    setOverlayRect(null);

    const label =
      batch.length === 1
        ? `Blocked ${batch[0].selector}`
        : `Blocked ${batch.length} elements`;

    showToast(label, () => {
      batch.forEach((rec) => {
        rec.el.style.display = rec.display;
        if (rec.ruleId) onRemoveRule(rec.ruleId);
      });
    });
  };

  const handleSliderInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setScrollVal(val);
    const { doc, root, iframe } = getEffectiveRoot(viewportRef, savedIframeRef);
    const target = findScrollTarget(doc, root, iframe);
    if (target.kind === 'el') {
      const max = Math.max(0, target.el.scrollHeight - target.el.clientHeight);
      target.el.scrollTo({ top: (val / 100) * max, behavior: 'auto' });
    } else {
      const max = Math.max(
        0,
        target.win.document.documentElement.scrollHeight - target.win.innerHeight
      );
      target.win.scrollTo({ top: (val / 100) * max, behavior: 'auto' });
    }
    recomputeOverlay(selectionRange, isPreviewing);
  };

  const { root } = getEffectiveRoot(viewportRef, savedIframeRef);
  const hasEl = selectionRange.length > 0;
  const reachedRoot = hasEl && selectionRange.length === 1 && selectionRange[0] === root;

  // Translucent frosted-glass palette aligned with Breeze theme (slightly transparent so background page shows through)
  const pillSurface = isIncognito
    ? 'rgba(28, 16, 46, 0.68)'
    : isDarkTheme
      ? 'rgba(18, 18, 24, 0.68)'
      : 'rgba(255, 255, 255, 0.72)';
  const pillBorder = isIncognito
    ? 'rgba(192, 132, 252, 0.30)'
    : isDarkTheme
      ? 'rgba(255, 255, 255, 0.16)'
      : 'rgba(9, 9, 11, 0.14)';
  const pillFg = isIncognito ? '#f6f1ff' : 'var(--vish-on-surface)';
  const pillMuted = isIncognito ? '#c4b5fd' : 'var(--vish-on-surface-variant)';
  const amberBg = isDarkTheme || isIncognito ? 'rgba(245, 158, 11, 0.22)' : 'rgba(217, 119, 6, 0.16)';
  const amberFg = isDarkTheme || isIncognito ? '#fbbf24' : '#b45309';

  return (
    <>
      {/* Crisp Red Selection Boundary Overlay */}
      {overlayRect && !isPreviewing && (
        <div
          data-breeze-picker-ui="true"
          className="fixed pointer-events-none z-[60] rounded-[8px]"
          style={{
            top: overlayRect.top,
            left: overlayRect.left,
            width: overlayRect.width,
            height: overlayRect.height,
            border: '2px solid #ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.16)',
            transition: 'top 0.14s ease-out, left 0.14s ease-out, width 0.14s ease-out, height 0.14s ease-out',
          }}
        >
          <div
            className="absolute left-[-2px] bg-[#ef4444] text-white text-[10.5px] font-bold px-[8px] py-[4px] whitespace-nowrap max-w-[280px] overflow-hidden text-ellipsis shadow-lg"
            style={{
              top: overlayRect.insideTop ? '4px' : '-24px',
              borderRadius: '6px 6px 6px 0',
              boxShadow: '0 4px 12px rgba(239, 68, 68, 0.35)',
            }}
          >
            {overlayRect.label}
          </div>
        </div>
      )}

      {/* Undo Toast */}
      {toastMsg && (
        <div
          data-breeze-picker-ui="true"
          role="status"
          aria-live="polite"
          className="fixed bottom-[128px] left-1/2 -translate-x-1/2 px-4 py-2 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-3 z-[80] shadow-xl max-w-[92vw] vish-fade-in"
          style={{
            backgroundColor: isDarkTheme || isIncognito ? 'rgba(244, 244, 245, 0.94)' : 'rgba(24, 24, 27, 0.94)',
            color: isDarkTheme || isIncognito ? '#09090b' : '#ffffff',
            backdropFilter: 'blur(12px)',
          }}
        >
          <span className="truncate">{toastMsg}</span>
          {toastUndoFn && (
            <button
              type="button"
              onClick={() => {
                const fn = toastUndoFn;
                setToastMsg(null);
                setToastUndoFn(null);
                fn();
              }}
              className="text-[12px] font-extrabold uppercase tracking-[0.04em] cursor-pointer shrink-0"
              style={{ color: isDarkTheme || isIncognito ? '#0284c7' : '#38bdf8' }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Floating Frosted-Glass Bottom Pill Bar (ONLY pill controls, slightly transparent) */}
      <div
        data-breeze-picker-ui="true"
        role="dialog"
        aria-label="Block Elements Controls"
        className="fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[min(94vw,430px)] rounded-[26px] border px-[12px] pt-[10px] pb-[12px] z-[70] flex flex-col gap-[10px] vish-sheet-up"
        style={{
          backgroundColor: pillSurface,
          borderColor: pillBorder,
          backdropFilter: 'blur(18px) saturate(150%)',
          WebkitBackdropFilter: 'blur(18px) saturate(150%)',
          boxShadow: isDarkTheme || isIncognito
            ? '0 16px 42px rgba(0, 0, 0, 0.62)'
            : '0 14px 36px rgba(9, 9, 11, 0.16)',
          color: pillFg,
        }}
      >
        <div className="flex items-center justify-between gap-[4px]">
          <button
            type="button"
            disabled={!hasEl || reachedRoot}
            onClick={handleExpand}
            title="Expand selection"
            className="flex-1 py-[8px] px-[4px] rounded-[14px] flex flex-col items-center justify-center gap-[3px] text-[11px] font-semibold cursor-pointer active:scale-95 transition-all disabled:opacity-35 disabled:pointer-events-none breeze-hover"
          >
            <VishIcon type="EXPAND" size={18} />
            <span>Expand</span>
          </button>

          <button
            type="button"
            disabled={!hasEl || expandHistory.length === 0}
            onClick={handleShrink}
            title="Shrink selection"
            className="flex-1 py-[8px] px-[4px] rounded-[14px] flex flex-col items-center justify-center gap-[3px] text-[11px] font-semibold cursor-pointer active:scale-95 transition-all disabled:opacity-35 disabled:pointer-events-none breeze-hover"
          >
            <VishIcon type="SHRINK" size={18} />
            <span>Shrink</span>
          </button>

          <button
            type="button"
            disabled={!hasEl}
            onClick={handlePreview}
            title="Preview without selected elements"
            className="flex-1 py-[8px] px-[4px] rounded-[14px] flex flex-col items-center justify-center gap-[3px] text-[11px] font-semibold cursor-pointer active:scale-95 transition-all disabled:opacity-35 disabled:pointer-events-none breeze-hover"
            style={
              isPreviewing
                ? { backgroundColor: amberBg, color: amberFg }
                : undefined
            }
          >
            <VishIcon type={isPreviewing ? 'EYE_OFF' : 'EYE'} size={18} />
            <span>Preview</span>
          </button>

          <button
            type="button"
            onClick={handleCancel}
            title="Cancel block elements"
            className="flex-1 py-[8px] px-[4px] rounded-[14px] flex flex-col items-center justify-center gap-[3px] text-[11px] font-semibold cursor-pointer active:scale-95 transition-all breeze-hover"
          >
            <VishIcon type="CLOSE" size={18} />
            <span>Cancel</span>
          </button>

          <button
            type="button"
            disabled={!hasEl}
            onClick={handleAdd}
            title="Confirm and block element"
            className="flex-1 py-[8px] px-[4px] rounded-[14px] flex flex-col items-center justify-center gap-[3px] text-[11px] font-semibold text-white cursor-pointer active:scale-95 transition-all disabled:opacity-35 disabled:pointer-events-none hover:brightness-95"
            style={{ backgroundColor: 'rgba(239, 68, 68, 0.88)' }}
          >
            <VishIcon type="CHECK" size={18} weight={500} />
            <span>Add</span>
          </button>
        </div>

        <div className="flex items-center gap-[10px] px-[6px] pt-[2px]">
          <span
            className="text-[10.5px] font-semibold tracking-[0.03em] uppercase whitespace-nowrap"
            style={{ color: pillMuted }}
          >
            Scroll
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={scrollVal}
            onChange={handleSliderInput}
            aria-label="Scroll page vertically"
            className="flex-1 breeze-picker-slider"
          />
        </div>
      </div>
    </>
  );
};
