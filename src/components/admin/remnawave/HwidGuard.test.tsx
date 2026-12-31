// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import HwidGuard from './HwidGuard';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../../api/client', () => ({ apiClient: api }));
const data = {
  version: 4,
  events: [],
  policy: {
    mode: 'manual',
    threshold: 3,
    warn_before: false,
    interval: 60,
    alerts: true,
    channel: 'fallback',
    recipients: 'excess',
    warning_recipients: 'all',
    warning: 'Старый текст',
    referral_warning: 'Рефералы',
    blocked: 'Блокировка',
    exempt: [],
    subject: 'Устройства',
  },
};
beforeEach(() => {
  api.get.mockResolvedValue({ data });
  api.post.mockReset();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <HwidGuard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
});
afterEach(cleanup);

it('editing a default warning never turns on automation or sends messages', async () => {
  fireEvent.click(await screen.findByText('Правила и тексты'));
  fireEvent.change(screen.getByDisplayValue('Старый текст'), { target: { value: 'Мой текст' } });
  api.post.mockResolvedValueOnce({
    data: { token: 'abc', text: 'Сохранить?', ids: [], blocks: [] },
  });
  fireEvent.click(screen.getByText('Проверить и посмотреть'));
  await screen.findByText('Сохранить?');
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post.mock.calls[0][1]).toEqual({
    kind: 'save',
    version: 4,
    policy: { ...data.policy, warning: 'Мой текст' },
  });
  fireEvent.click(screen.getByText('Отмена'));
  expect(api.post).toHaveBeenCalledTimes(1);
});
it('shows linked accounts and requires explicit confirmation', async () => {
  api.post.mockResolvedValueOnce({
    data: {
      ...data,
      groups: [
        {
          key: 'device',
          trials: [15],
          amount: 0,
          reviewed: false,
          repeated: {},
          marker: 'marker',
          device: '…ABCD',
          accounts: [
            {
              id: 15,
              rank: 3,
              name: 'User',
              created: '2026-03-01T00:00:00Z',
              eligible: true,
              earned: 3200,
              linked: true,
              inviter: 5,
              codes: ['WELCOME'],
            },
          ],
          rewards: [],
          linked: true,
        },
      ],
    },
  });
  fireEvent.click(await screen.findByText('Проверить сейчас'));
  fireEvent.click(await screen.findByText('…ABCD'));
  expect(screen.getByText(/WELCOME/)).toBeTruthy();
  api.post.mockResolvedValueOnce({
    data: { token: 'xyz', text: 'Проверьте #15', ids: [15], blocks: [15] },
  });
  fireEvent.click(screen.getByText('Блокировать'));
  await screen.findByText('Проверьте #15');
  expect(api.post).toHaveBeenCalledTimes(2);
  expect(api.post.mock.calls[1][1]).toEqual({
    kind: 'block',
    version: 4,
    group: 'device',
    target: 15,
  });
  api.post.mockResolvedValueOnce({ data: { result: 'Готово' } });
  fireEvent.click(screen.getByText('Подтвердить'));
  await waitFor(() => expect(api.post.mock.calls[2][0]).toMatch(/confirm\/xyz$/));
  await screen.findByText('Готово');
});

it('previews both formatted notices without sending or trusting arbitrary markup', async () => {
  fireEvent.click(await screen.findByText('Правила и тексты'));
  api.post.mockResolvedValueOnce({
    data: {
      token: 'abc',
      text: 'Сохранить?',
      ids: [],
      blocks: [],
      messages: {
        Предупреждение: '<b>Важно</b><img src=x>',
        Блокировка: '<a href="https://t.me/tdlcloud">Поддержка</a>',
      },
    },
  });
  fireEvent.click(screen.getByText('Проверить и посмотреть'));
  expect((await screen.findByText('Важно')).tagName).toBe('B');
  fireEvent.click(screen.getByText('Почта'));
  expect(screen.getByText('Поддержка').getAttribute('href')).toBe('https://t.me/tdlcloud');
  expect(document.querySelector('dialog img')).toBeNull();
  expect(api.post).toHaveBeenCalledTimes(1);
});

it('hides quiet groups and can review and restore a historical payment', async () => {
  const group = {
    key: 'abc',
    device: '…111',
    marker: 'def',
    reviewed: false,
    accounts: [],
    linked: true,
    amount: 6060,
    repeated: {},
    trials: [],
    rewards: [{ id: 1, source: null, owner: 1, friend: 2, amount: 6060 }],
  };
  api.post.mockResolvedValueOnce({
    data: {
      ...data,
      groups: [group, { ...group, key: 'other', device: '…222', rewards: [], amount: 0 }],
    },
  });
  fireEvent.click(await screen.findByText('Проверить сейчас'));
  fireEvent.click(await screen.findByText('…111'));
  expect(screen.queryByText('…222')).toBeNull();
  expect(screen.queryByText('Отменить начисление')).toBeNull();
  expect(screen.queryByText(/предупредить группу/i)).toBeNull();
  api.post.mockResolvedValueOnce({ data: { version: 5 } });
  fireEvent.click(screen.getByText('✓ Проверено'));
  await waitFor(() => expect(screen.queryByText('…111')).toBeNull());
  expect(api.post.mock.calls[1][1]).toEqual({ group: 'abc', marker: 'def', reviewed: true });
  fireEvent.click(screen.getByText('Проверено'));
  fireEvent.click(await screen.findByText('…111'));
  expect(screen.getByText('Вернуть на проверку')).toBeTruthy();
});

it('prepares trial protection, then only requests a preview', async () => {
  fireEvent.click(await screen.findByText('Правила и тексты'));
  fireEvent.click(screen.getByText('2-й аккаунт предупредить, с 3-го блокировать'));
  expect(api.post).not.toHaveBeenCalled();
  api.post.mockResolvedValueOnce({
    data: { token: 'x', text: 'Проверка', ids: [2, 3], blocks: [3] },
  });
  fireEvent.click(screen.getByText('Проверить и посмотреть'));
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  expect(api.post.mock.calls[0][1].policy).toEqual({
    ...data.policy,
    mode: 'block',
    channel: 'both',
    warn_before: true,
  });
});

it('shows a paid-to-trial transition without implying a block', async () => {
  const base = {
    name: 'User',
    created: '2026-12-12T00:00:00Z',
    eligible: false,
    codes: [],
    earned: 0,
    linked: false,
  };
  api.post.mockResolvedValueOnce({
    data: {
      ...data,
      groups: [
        {
          key: 'change',
          device: '…DEAD',
          amount: 0,
          repeated: {},
          trials: [],
          transitions: 1,
          rewards: [],
          accounts: [
            {
              ...base,
              id: 11,
              account_rank: 1,
              reason: 'Есть история платной подписки',
              subscription: { label: 'Платная подписка истекла', end: '2026-12-10T21:54:00Z' },
            },
            {
              ...base,
              id: 12,
              account_rank: 2,
              subscription: { label: 'Триал активен до', end: '2027-01-03T00:00:00Z' },
              transition: { source: 11, ended: '2026-12-10T21:54:00Z' },
            },
          ],
        },
      ],
    },
  });
  fireEvent.click(await screen.findByText('Проверить сейчас'));
  fireEvent.click(await screen.findByRole('button', { name: /Платная → триал/ }));
  fireEvent.click(screen.getByText('…DEAD'));
  expect(screen.getByText(/Платная подписка истекла.*00:54/)).toBeTruthy();
  expect(screen.getByText(/Триал активен до.*03:00/)).toBeTruthy();
  expect(screen.getByText(/Без автоблокировки · Есть история/)).toBeTruthy();
  expect(screen.getByText('#11').getAttribute('href')).toBe('/admin/users/11');
  expect(screen.queryByText('Блокировать')).toBeNull();
});

it('keeps extended trials in manual review without trial actions', async () => {
  api.post.mockResolvedValueOnce({
    data: {
      ...data,
      groups: [
        {
          key: 'extended',
          device: '…7776',
          amount: 0,
          repeated: {},
          trials: [],
          manual: 1,
          rewards: [],
          accounts: [
            {
              id: 7776,
              name: 'User',
              created: '2026-11-10T21:53:00Z',
              eligible: false,
              codes: [],
              earned: 0,
              reason: 'Триал на ручной проверке',
              extensions: [
                {
                  subscription_id: 6926,
                  reason: 'Источник продления неизвестен',
                  expected: '2026-11-13T21:53:00Z',
                  end: '2027-01-10T07:28:08Z',
                },
              ],
            },
          ],
        },
      ],
    },
  });
  fireEvent.click(await screen.findByText('Проверить сейчас'));
  expect(await screen.findByText('…7776')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Продления/ }));
  fireEvent.click(screen.getByText('…7776'));
  expect(screen.getByText(/Источник продления неизвестен/)).toBeTruthy();
  expect(screen.getByText(/Фактически до.*10:28/)).toBeTruthy();
  expect(screen.queryByText('Блокировать')).toBeNull();
});
