// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { RetrySummary } from './BroadcastDeliveryStats';

afterEach(cleanup);
const stats = {
  attempts: 134,
  recovered: 130,
  pending: 3,
  skipped: 1,
  exhausted: 0,
  next_at: Date.UTC(2027, 0, 1, 0, 1, 15) / 1000,
};

it('hides retry details on older broadcasts', () => {
  expect(render(<RetrySummary stats={null} />).container.textContent).toBe('');
});
it('shows retries, exclusions and Moscow time', () => {
  render(<RetrySummary stats={stats} />);
  expect(screen.getByText(/03:01:15 МСК/)).toBeTruthy();
  expect(screen.getByText('130')).toBeTruthy();
  expect(screen.getByText(/Исключены.*1/)).toBeTruthy();
});
it('summarizes pending and recovered in the list', () => {
  render(<RetrySummary stats={stats} compact />);
  expect(screen.getByText(/Повторов 134 · успешно 130 · ждут 3/)).toBeTruthy();
});
