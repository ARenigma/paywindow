"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useModalSheet } from "@/hooks/use-modal-sheet";

export function SheetRoot({
  open,
  onClose,
  labelledBy,
  children,
  panelClassName = "",
}: {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  children: ReactNode;
  panelClassName?: string;
}) {
  const [mounted, setMounted] = useState(open);
  const [show, setShow] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const { panelRef } = useModalSheet({ mounted, visible: show, onClose });

  useEffect(() => {
    if (open) {
      setMounted(true);
      closeTimerRef.current = window.setTimeout(() => setShow(true), 0);
      return () => {
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current);
        }
      };
    }

    setShow(false);
    const panel = panelRef.current;
    const fallbackMs = 240;

    const finishClose = () => {
      setMounted(false);
    };

    if (!panel) {
      closeTimerRef.current = window.setTimeout(finishClose, fallbackMs);
      return () => {
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current);
        }
      };
    }

    const onEnd = (event: TransitionEvent) => {
      if (event.target !== panel) {
        return;
      }
      if (
        event.propertyName !== "translate" &&
        event.propertyName !== "opacity" &&
        event.propertyName !== "transform"
      ) {
        return;
      }
      panel.removeEventListener("transitionend", onEnd);
      finishClose();
    };

    panel.addEventListener("transitionend", onEnd);
    closeTimerRef.current = window.setTimeout(() => {
      panel.removeEventListener("transitionend", onEnd);
      finishClose();
    }, fallbackMs + 40);

    return () => {
      panel.removeEventListener("transitionend", onEnd);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, [open, panelRef]);

  const onBackdropClick = useCallback(() => {
    onClose();
  }, [onClose]);

  const stopBubble = useCallback((event: React.MouseEvent) => {
    event.stopPropagation();
  }, []);

  if (!mounted) {
    return null;
  }

  return (
    <div
      className="sheet-wrap"
      data-open={show ? "true" : "false"}
      role="dialog"
      aria-modal
      aria-labelledby={labelledBy}
    >
      <button
        type="button"
        className="sheet-mask"
        aria-label="Close"
        onClick={onBackdropClick}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`sheet-panel-motion glass-panel ${panelClassName}`}
        onClick={stopBubble}
      >
        {children}
      </div>
    </div>
  );
}