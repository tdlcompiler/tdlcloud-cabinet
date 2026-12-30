// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { safeLocal } from '../utils/safeStorage';
import ReferralPromoBanner from './ReferralPromoBanner';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'ru' } }),
}));

const promo = {
  starts_at: '2027-01-01T00:00:00+03:00',
  ends_at: '2027-01-11T00:00:00+03:00',
  min_topup_kopeks: 12000,
  base_bonus_kopeks: 3000,
  inviter_bonus_kopeks: 6000,
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  safeLocal.removeItem('referral-promo-dismissed');
});

describe('ReferralPromoBanner', () => {
  it('starts on Moscow midnight and ticks even on a page opened before the offer', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(promo.starts_at) - 1000);
    render(<ReferralPromoBanner promo={promo} />);
    expect(screen.queryByRole('timer')).toBeNull();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('timer').textContent).toContain('10referral.promoDays');
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('timer').textContent).toContain('59referral.promoSeconds');
  });

  it('hides at the exclusive end without refreshing', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(promo.ends_at) - 1000);
    render(<ReferralPromoBanner promo={promo} />);
    expect(screen.getByRole('timer').textContent).toContain('01referral.promoSeconds');
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('dismisses only the dashboard banner for this offer', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(promo.starts_at));
    const dashboard = () =>
      render(
        <MemoryRouter>
          <ReferralPromoBanner compact promo={promo} />
        </MemoryRouter>,
      );
    const first = dashboard();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/referral');
    fireEvent.click(screen.getByRole('button'));
    first.unmount();
    dashboard();
    expect(screen.queryByRole('timer')).toBeNull();
    render(<ReferralPromoBanner promo={promo} />);
    expect(screen.getByRole('timer')).toBeTruthy();
  });
});
