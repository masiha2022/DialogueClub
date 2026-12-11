import React, { memo, useMemo } from 'react';
import type { CafeMember } from '../../types/game';
import { VirtualWindow } from './VirtualWindow';

export type MembersDetailedVirtualListProps = {
  members: CafeMember[];
  /** px — default ~72 for one compact row */
  rowHeight?: number;
  /** px viewport — default 560 */
  height?: number;
  className?: string;
  renderRow: (member: CafeMember, index: number) => React.ReactNode;
};

/**
 * Wave-2: virtualized detailed member list.
 * Drop-in around the existing row JSX inside CafeMembersScreen.
 */
export const MembersDetailedVirtualList = memo(function MembersDetailedVirtualList({
  members,
  rowHeight = 72,
  height = 560,
  className = '',
  renderRow,
}: MembersDetailedVirtualListProps) {
  const viewportHeight = useMemo(() => {
    if (typeof window === 'undefined') return height;
    // Cap to ~70dvh like the previous max-h class
    const seventy = Math.round(window.innerHeight * 0.7);
    return Math.min(height, Math.max(240, seventy));
  }, [height]);

  if (members.length === 0) return null;

  // Small lists: no virtualization overhead
  if (members.length <= 24) {
    return (
      <div
        className={`divide-y divide-slate-200 dark:divide-white/8 max-h-[min(70dvh,560px)] overflow-y-auto overscroll-contain ${className}`.trim()}
      >
        {members.map((m, idx) => (
          <div key={m.id}>{renderRow(m, idx)}</div>
        ))}
      </div>
    );
  }

  return (
    <VirtualWindow
      items={members}
      rowHeight={rowHeight}
      height={viewportHeight}
      overscan={8}
      className={`divide-y divide-slate-200 dark:divide-white/8 overscroll-contain ${className}`.trim()}
      getKey={(m) => m.id}
      renderRow={(m, idx) => renderRow(m, idx)}
    />
  );
});

export default MembersDetailedVirtualList;
