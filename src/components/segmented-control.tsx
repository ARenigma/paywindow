"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
  isSelected,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
  isSelected?: (optionValue: T) => boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState({ width: 0, x: 0 });

  const measure = useCallback(() => {
    const active = buttonRefs.current[value];
    const track = trackRef.current;
    if (!active || !track) {
      return;
    }
    const trackRect = track.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    setIndicator({
      width: activeRect.width,
      x: activeRect.left - trackRect.left,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track) {
      return;
    }
    const observer = new ResizeObserver(() => {
      measure();
    });
    observer.observe(track);
    for (const option of options) {
      const button = buttonRefs.current[option.value];
      if (button) {
        observer.observe(button);
      }
    }
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, options, value]);

  return (
    <div
      ref={trackRef}
      className={`segmented ${className}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      <span
        className="segmented-indicator"
        aria-hidden
        style={{
          width: indicator.width,
          transform: `translateX(${indicator.x}px)`,
          opacity: indicator.width > 0 ? 1 : 0,
        }}
      />
      {options.map((option) => {
        const selected = isSelected
          ? isSelected(option.value)
          : option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttonRefs.current[option.value] = node;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            className="segmented-option btn-press touch-target"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}