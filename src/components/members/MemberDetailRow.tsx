import React, { memo } from 'react';
import type { CafeMember } from '../../types/game';

/**
 * Placeholder for progressive extraction of the detailed member row.
 * Full row remains in CafeMembersScreen until contact/call UI is fully props-driven.
 * VirtualWindow can wrap this once height is stabilized (~88px).
 */
export type MemberDetailRowProps = {
  member: CafeMember;
  isInLobby: boolean;
  bulkDeleteMode?: boolean;
  bulkSelected?: boolean;
  onToggleBulk?: () => void;
  children?: React.ReactNode;
};

export const MemberDetailRow = memo(function MemberDetailRow({
  member,
  children,
}: MemberDetailRowProps) {
  return (
    <div
      data-member-id={member.id}
      className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
    >
      {children}
    </div>
  );
});
