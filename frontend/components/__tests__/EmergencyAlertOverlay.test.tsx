import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { makeAlert } from '@/test/fakeSocket';

import { EmergencyAlertOverlay } from '../EmergencyAlertOverlay';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

function renderOverlay(contact?: { name: string | null; phone: string | null }) {
  render(
    <EmergencyAlertOverlay alert={makeAlert({ alert_type: 'manual_sos' })} others={0} elderName="John Doe"
      contact={contact} pending={false} ringing onAcknowledge={() => {}} onMute={() => {}} />,
  );
}

describe('SOS screen contact actions', () => {
  it('opens WhatsApp to the saved emergency contact with a prefilled message', () => {
    renderOverlay({ name: 'Rafi', phone: '0812-3456-7890' });
    const link = screen.getByRole('link', { name: /WhatsApp Rafi/ });
    const href = link.getAttribute('href') ?? '';
    expect(href.startsWith('https://wa.me/6281234567890?text=')).toBe(true);
    expect(decodeURIComponent(href)).toContain('John Doe menekan tombol SOS');
    expect(screen.getByRole('link', { name: /Panggil 119/ })).toHaveAttribute('href', 'tel:119');
  });

  it('points to Profil when no WhatsApp number is saved', () => {
    renderOverlay({ name: null, phone: null });
    expect(screen.getByRole('link', { name: /Tambahkan nomor WhatsApp pengasuh/ })).toHaveAttribute('href', '/profil');
  });
});
