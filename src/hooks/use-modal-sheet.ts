"use client";

import { useEffect, useRef } from "react";

export function useModalSheet(
  options: {
    mounted: boolean;
    visible: boolean;
    onClose: () => void;
  },
): { panelRef: import("react").RefObject<HTMLDivElement | null> } {
  const { mounted, visible, onClose } = options;
  const panelRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mounted) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mounted, onClose]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    lastTriggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    panel?.focus({ preventScroll: true });
    const focusable = panel?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusable?.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = previousOverflow;
      const trigger = lastTriggerRef.current;
      if (trigger?.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [visible]);

  return { panelRef };
}