import { describe, expect, it } from 'vitest';

import { whatsappLink } from '../whatsapp';

describe('whatsappLink', () => {
  it('turns Indonesian local numbers into international digits', () => {
    expect(whatsappLink('0812-3456-7890')).toBe('https://wa.me/6281234567890');
    expect(whatsappLink('812 3456 7890')).toBe('https://wa.me/6281234567890');
    expect(whatsappLink('+62 812 3456 7890')).toBe('https://wa.me/6281234567890');
    expect(whatsappLink('0061 412 345 678')).toBe('https://wa.me/61412345678');
  });

  it('adds the message as encoded text', () => {
    expect(whatsappLink('081234567890', 'SOS & cek')).toBe('https://wa.me/6281234567890?text=SOS%20%26%20cek');
  });

  it('rejects empty or implausible numbers', () => {
    expect(whatsappLink('')).toBeNull();
    expect(whatsappLink(null)).toBeNull();
    expect(whatsappLink('119')).toBeNull();
  });
});
