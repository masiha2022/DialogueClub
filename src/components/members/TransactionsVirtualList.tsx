import React, { memo, useMemo } from 'react';
import type { MemberAccountTransaction } from '../../types/game';
import { VirtualWindow } from './VirtualWindow';

export type TransactionsVirtualListProps = {
  transactions: MemberAccountTransaction[];
  rowHeight?: number;
  height?: number;
  className?: string;
  renderRow: (tx: MemberAccountTransaction, index: number) => React.ReactNode;
};

/**
 * Virtualized account transaction list for member profile / cashier history.
 * Uses fixed row height; keep rows compact (~56–64px).
 */
export const TransactionsVirtualList = memo(function TransactionsVirtualList({
  transactions,
  rowHeight = 60,
  height = 360,
  className = '',
  renderRow,
}: TransactionsVirtualListProps) {
  const viewportHeight = useMemo(() => {
    if (typeof window === 'undefined') return height;
    const forty = Math.round(window.innerHeight * 0.4);
    return Math.min(height, Math.max(180, forty));
  }, [height]);

  if (transactions.length === 0) return null;

  if (transactions.length <= 20) {
    return (
      <div
        className={`divide-y divide-slate-200 dark:divide-white/8 max-h-[min(40dvh,360px)] overflow-y-auto overscroll-contain ${className}`.trim()}
      >
        {transactions.map((tx, idx) => (
          <div key={tx.id || `${tx.createdAt}-${idx}`}>{renderRow(tx, idx)}</div>
        ))}
      </div>
    );
  }

  return (
    <VirtualWindow
      items={transactions}
      rowHeight={rowHeight}
      height={viewportHeight}
      overscan={6}
      className={`divide-y divide-slate-200 dark:divide-white/8 overscroll-contain ${className}`.trim()}
      getKey={(tx, idx) => tx.id || `${tx.createdAt}-${idx}`}
      renderRow={(tx, idx) => renderRow(tx, idx)}
    />
  );
});

export default TransactionsVirtualList;
