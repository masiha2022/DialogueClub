import { describe, expect, it } from 'vitest';
import { normalizeSmsRecipientPhone } from '../mobileSms';

describe('normalizeSmsRecipientPhone', () => {
  it('keeps local 09 format', () => {
    expect(normalizeSmsRecipientPhone('09121234567')).toBe('09121234567');
  });

  it('converts +98 to local 0', () => {
    expect(normalizeSmsRecipientPhone('+989121234567')).toBe('09121234567');
  });

  it('converts 0098 to local 0', () => {
    expect(normalizeSmsRecipientPhone('00989121234567')).toBe('09121234567');
  });

  it('converts 98… without plus', () => {
    expect(normalizeSmsRecipientPhone('989121234567')).toBe('09121234567');
  });

  it('converts Persian digits', () => {
    expect(normalizeSmsRecipientPhone('۰۹۱۲۱۲۳۴۵۶۷')).toBe('09121234567');
  });

  it('strips spaces and dashes', () => {
    expect(normalizeSmsRecipientPhone('0912 123-4567')).toBe('09121234567');
  });

  it('returns empty for blank', () => {
    expect(normalizeSmsRecipientPhone('   ')).toBe('');
  });
});
