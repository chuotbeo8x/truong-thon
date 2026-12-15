import { useEffect, useId, useRef } from 'react';

interface OverlayEntry {
  id: string;
  onEscape: () => void;
  previousFocus: HTMLElement | null;
}

const overlayStack: OverlayEntry[] = [];
let keydownBound = false;

function handleGlobalKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || overlayStack.length === 0) return;
  const top = overlayStack[overlayStack.length - 1];
  e.stopPropagation();
  top.onEscape();
}

function pushOverlay(entry: OverlayEntry) {
  overlayStack.push(entry);
  if (overlayStack.length === 1) {
    document.body.style.overflow = 'hidden';
  }
  if (!keydownBound) {
    window.addEventListener('keydown', handleGlobalKeyDown);
    keydownBound = true;
  }
}

function removeOverlay(id: string) {
  const index = overlayStack.findIndex((item) => item.id === id);
  if (index === -1) return;
  const [removed] = overlayStack.splice(index, 1);

  if (overlayStack.length === 0) {
    document.body.style.overflow = '';
    if (keydownBound) {
      window.removeEventListener('keydown', handleGlobalKeyDown);
      keydownBound = false;
    }
  }

  if (
    removed.previousFocus &&
    removed.previousFocus.isConnected &&
    typeof removed.previousFocus.focus === 'function'
  ) {
    requestAnimationFrame(() => {
      removed.previousFocus?.focus();
    });
  }
}

/**
 * Shared hook to coordinate stacked Modals, BottomSheets, OffCanvas drawers, and Dialogs:
 * - Reference-counted body scroll locking
 * - Top-most Escape handling (only closes the top overlay)
 * - Focus restoration on close
 */
export function useOverlayStack(
  isOpen: boolean,
  onClose: () => void,
  disabled: boolean = false
) {
  const id = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const disabledRef = useRef(disabled);

  onCloseRef.current = onClose;
  disabledRef.current = disabled;

  useEffect(() => {
    if (!isOpen) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    pushOverlay({
      id,
      previousFocus,
      onEscape: () => {
        if (!disabledRef.current) {
          onCloseRef.current();
        }
      },
    });

    const rafId = requestAnimationFrame(() => {
      const node = containerRef.current;
      if (node && !node.contains(document.activeElement)) {
        node.focus();
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      removeOverlay(id);
    };
  }, [isOpen, id]);

  return containerRef;
}
