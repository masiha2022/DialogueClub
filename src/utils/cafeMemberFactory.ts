import { buildPortraitAvatarDataUrl } from '../data/defaultCafeMembers';
import type { CafeMember, MemberGender } from '../types/game';
import { generateLocalId, parsePhoneListInput, syncMemberPhoneFields } from './persian';

export function createCafeMember(
  name: string,
  phone: string,
  avatarUrl?: string,
  fallbackVariant = 0,
  notes?: string,
  gender?: MemberGender,
  birthDate?: string,
  phones?: string[]
): CafeMember {
  const syncedPhones = syncMemberPhoneFields(
    phones && phones.length > 0 ? phones : parsePhoneListInput(phone)
  );
  return {
    id: generateLocalId('member'),
    name: name.trim(),
    phone: syncedPhones.phone,
    ...(syncedPhones.phones ? { phones: syncedPhones.phones } : {}),
    gender,
    birthDate,
    avatarUrl: avatarUrl || buildPortraitAvatarDataUrl(fallbackVariant),
    notes: notes?.trim() || undefined,
    createdAt: Date.now(),
  };
}

// Re-export for gradual migration from screen module
export { parsePhoneListInput };
