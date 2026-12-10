import React, { useCallback, useMemo, useRef, useState, memo } from 'react';

type Props<T> = {
  items: T[];
  rowHeight: number;
  /** Visible viewport height in px */
  height: number;
  overscan?: number;
  className?: string;
  getKey: (item: T, index: number) => string;
  renderRow: (item: T, index: number) => React.ReactNode;
};

/**
 * Lightweight fixed-row virtual list (no extra dependency).
 * Suitable for long club member lists on mobile.
 */
function VirtualWindowInner<T>({
  items,
  rowHeight,
  height,
  overscan = 6,
  className,
  getKey,
  renderRow,
}: Props<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setScrollTop(el.scrollTop);
  }, []);

  const total = items.length;
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const visibleCount = Math.ceil(height / rowHeight) + overscan * 2;
  const end = Math.min(total, start + visibleCount);
  const slice = useMemo(() => items.slice(start, end), [items, start, end]);
  const offsetY = start * rowHeight;
  const innerHeight = total * rowHeight;

  return (
    <div
      ref={ref}
      onScroll={onScroll}
      className={className}
      style={{ height, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}
    >
      <div style={{ height: innerHeight, position: 'relative' }}>
        <div style={{ transform: `translateY(${offsetY}px)` }}>
          {slice.map((item, i) => {
            const index = start + i;
            return (
              <div key={getKey(item, index)} style={{ height: rowHeight }}>
                {renderRow(item, index)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const VirtualWindow = memo(VirtualWindowInner) as typeof VirtualWindowInner;
