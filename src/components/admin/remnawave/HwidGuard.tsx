import DOMPurify from 'dompurify';
import { useState, useRef } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  LuScanLine,
  LuSettings2,
  LuHistory,
  LuLink,
  LuMail,
  LuSearch,
  LuShield,
  LuTriangleAlert,
} from 'react-icons/lu';
import { apiClient } from '../../../api/client';

interface Policy {
  mode: 'manual' | 'watch' | 'block';
  warn_before: boolean;
  threshold: number;
  interval: number;
  channel: string;
  recipients: string;
  warning_recipients: string;
  alerts: boolean;
  exempt: number[];
  subject: string;
  warning: string;
  referral_warning: string;
  blocked: string;
}
interface Info {
  version: number;
  policy: Policy;
  events: { at: string; text: string }[];
  last_scan: string | null;
}
interface Account {
  id: number;
  name: string;
  rank: number;
  created: string;
  warn_due?: boolean;
  account_rank?: number | null;
  status?: string;
  subscription?: { label: string; end: string | null };
  extensions?: { subscription_id: number; reason: string; expected: string | null; end: string }[];
  transition?: { source: number; ended: string } | null;
  eligible: boolean;
  reason: string;
  telegram: boolean;
  email: boolean;
  linked: boolean;
  inviter: number | null;
  codes: string[];
  earned: number;
  contact: boolean;
}
interface Group {
  key: string;
  device: string;
  accounts: Account[];
  linked: boolean;
  unknown: boolean;
  reviewed: boolean;
  marker: string;
  amount: number;
  repeated: Record<string, number[]>;
  manual?: number;
  transitions?: number;
  warnings?: number[];
  trials: number[];
  rewards: { id: number; source: number | null; owner: number; friend: number; amount: number }[];
}
interface Preview {
  messages?: Record<string, string>;
  token: string;
  text: string;
  ids: number[];
  blocks: number[];
}
type Action =
  | { kind: 'save'; policy: Policy }
  | {
      kind: 'block' | 'reverse' | 'warn' | 'referral';
      selection?: string[];
      group?: string;
      target?: number;
    };
const base = '/cabinet/admin/remnawave/hwid';
const modes = { manual: 'Только вручную', watch: 'Наблюдение', block: 'Автоблокировка' };
const scopes = {
  all: 'Все в группе',
  first: 'Самый ранний аккаунт',
  excess: 'Кандидаты на блокировку',
};
const rub = (v: number) =>
  (v / 100).toLocaleString('ru-RU', { style: 'currency', currency: 'RUB' });
const date = (v: string) =>
  new Date(v).toLocaleString('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Moscow',
  });
const secondary = 'btn-secondary inline-flex items-center justify-center gap-2 text-sm';
const small = 'rounded-lg bg-dark-700/50 px-3 py-2 text-sm text-dark-200 hover:bg-dark-700';
const danger = 'rounded-lg bg-error-500/10 px-3 py-2 text-sm text-error-400 hover:bg-error-500/20';

function NoticePreview({ messages }: { messages: Record<string, string> }) {
  const [email, setEmail] = useState(false);
  if (!Object.keys(messages).length) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <strong className="mr-auto">Предпросмотр</strong>
        {['Telegram', 'Почта'].map((name, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={email === Boolean(i)}
            className="rounded-lg px-3 py-1.5 aria-pressed:bg-primary-500/20 aria-pressed:text-primary-300"
            onClick={() => setEmail(Boolean(i))}
          >
            {name}
          </button>
        ))}
      </div>
      {Object.entries(messages).map(([title, body]) => (
        <div key={title}>
          <div className="mb-1 text-xs text-dark-300">{title}</div>
          <div
            className={`whitespace-pre-wrap break-words p-4 text-sm leading-relaxed [&_a]:underline [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-primary-400 [&_blockquote]:pl-3 ${email ? 'rounded bg-white font-[Arial] text-gray-900 [&_a]:text-blue-700' : 'rounded-2xl rounded-bl-sm bg-dark-800 [&_a]:text-primary-300'}`}
            dangerouslySetInnerHTML={{
              __html: DOMPurify.sanitize(body, {
                ALLOWED_TAGS: ['b', 'i', 'u', 's', 'code', 'blockquote', 'a'],
                ALLOWED_ATTR: ['href'],
                ALLOWED_URI_REGEXP: /^https?:\/\//i,
              }),
            }}
          />
        </div>
      ))}
    </section>
  );
}

function Settings({ policy: p, save }: { policy: Policy; save: (a: Action) => void }) {
  const [mode, setMode] = useState(p.mode);
  const select = (
    name: 'channel' | 'warning_recipients' | 'recipients',
    label: string,
    options: Record<string, string>,
  ) => (
    <label className="space-y-2">
      <span>{label}</span>
      <select name={name} defaultValue={p[name]} className="input w-full">
        {Object.entries(options).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <form
      className="space-y-4 text-sm text-dark-200"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const get = (k: string) => String(form.get(k) ?? '').trim();
        save({
          kind: 'save',
          policy: {
            mode,
            threshold: Number(get('threshold')),
            interval: Number(get('interval')),
            warn_before: form.has('warn_before'),
            alerts: form.has('alerts'),
            exempt: get('exempt')
              .split(/[,\s]+/)
              .filter(Boolean)
              .map(Number),
            channel: get('channel'),
            recipients: get('recipients'),
            warning_recipients: get('warning_recipients'),
            subject: get('subject'),
            warning: get('warning'),
            referral_warning: get('referral_warning'),
            blocked: get('blocked'),
          },
        });
      }}
    >
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">Правила проверки</h3>
          <button
            type="button"
            className="rounded-lg bg-accent-500/10 px-3 py-2 text-accent-300 hover:bg-accent-500/20"
            onClick={(event) => {
              const form = event.currentTarget.form!;
              setMode('block');
              for (const [name, value] of Object.entries({
                threshold: '3',
                channel: 'both',
                recipients: 'excess',
              })) {
                (form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement).value =
                  value;
              }
              for (const name of ['alerts', 'warn_before'])
                (form.elements.namedItem(name) as HTMLInputElement).checked = true;
            }}
          >
            2-й аккаунт предупредить, с 3-го блокировать
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(modes) as Policy['mode'][]).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-xl border p-3 text-left ${mode === m ? 'border-accent-500 bg-accent-500/10 text-accent-300' : 'border-dark-700'}`}
            >
              <b>{modes[m]}</b>
              <span className="mt-1 block text-xs text-dark-300">
                {
                  {
                    manual: 'Фоновая проверка выключена',
                    watch: 'Проверки без блокировок',
                    block: 'Блокировать подходящие триалы',
                  }[m]
                }
              </span>
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Начиная с аккаунта №
            <input
              required
              name="threshold"
              className="input mt-2 w-full"
              type="number"
              min={2}
              max={50}
              defaultValue={p.threshold}
            />
          </label>
          <label>
            Интервал в минутах
            <input
              required
              name="interval"
              className="input mt-2 w-full"
              type="number"
              min={15}
              max={1440}
              defaultValue={p.interval}
            />
          </label>
        </div>
        <p className="text-dark-300">
          Считаем аккаунты по дате регистрации, включая платные подписки и истёкшие триалы.
          Администраторов и исключения пропускаем. Блокируем только активный триал без оплат. Группы
          с неизвестными участниками защищены.
        </p>
        <label hidden={mode !== 'block'}>
          <input
            type="checkbox"
            className="mr-2"
            name="warn_before"
            defaultChecked={p.warn_before}
          />
          За один аккаунт до порога однократно отправить предупреждение. При пороге 2 первый аккаунт
          не уведомляем.
        </label>
        {mode === 'block' && (
          <p className="rounded-xl bg-warning-500/10 p-3 text-warning-400">
            После подтверждения правило затронет и существующие совпадения. После ручной
            разблокировки бот не блокирует этот аккаунт повторно. Комиссии автоматически не
            списываются.
          </p>
        )}
        <label className="block">
          Исключения из блокировок и уведомлений
          <input
            name="exempt"
            className="input mt-2 w-full"
            defaultValue={p.exempt.join(', ')}
            placeholder="ID аккаунтов через запятую"
            pattern="[0-9, ]*"
          />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="alerts" defaultChecked={p.alerts} />
          Сообщать в админ-канал только об отправленных предупреждениях и блокировках
        </label>
      </section>
      <section className="card space-y-4">
        <h3 className="text-lg font-semibold">Сообщения пользователям</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {select(
            'warning_recipients',
            'Предупреждение о триале · только активные триалы без оплат',
            scopes,
          )}
          {select('recipients', 'При блокировке', {
            ...scopes,
            excess: 'Только заблокированные',
            none: 'Никому',
          })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {select('channel', 'Канал', {
            fallback: 'Telegram, при отсутствии — почта',
            telegram: 'Только Telegram',
            email: 'Подтверждённая почта',
            both: 'Оба канала',
          })}
          <label>
            Тема письма
            <input
              className="input mt-2 w-full"
              name="subject"
              required
              maxLength={150}
              defaultValue={p.subject}
            />
          </label>
        </div>
        <p className="text-dark-300">
          Пишем на подтверждённые адреса, включая почту из Яндекса. Заблокированный получает текст
          блокировки, остальные выбранные аккаунты — предупреждение. Поддерживаются обычный текст и
          HTML.
          <span className="mt-2 block text-dark-300">
            {'Теги: b, i, u, s, code, blockquote. Пример ссылки'}
          </span>
          <code className="block break-all text-xs text-primary-400">
            {'<a href="https://law.tdlcloud.ru/terms">Публичная оферта</a>'}
          </code>
        </p>
        {(['warning', 'referral_warning', 'blocked'] as const).map((field) => (
          <label key={field} className="block">
            {
              {
                warning: 'Предупреждение о триале',
                referral_warning: 'Предупреждение за рефералов',
                blocked: 'Сообщение о блокировке',
              }[field]
            }
            <textarea
              className="input mt-2 min-h-28 w-full"
              required
              maxLength={1500}
              name={field}
              defaultValue={p[field]}
            />
          </label>
        ))}
      </section>
      <button type="submit" className="btn-primary">
        Проверить и посмотреть
      </button>
    </form>
  );
}

const categories = {
  queue: 'На проверку',
  trial: 'Триалы',
  manual: 'Продления',
  switch: 'Платная → триал',
  referral: 'Начисления',
  promo: 'Промокоды',
  done: 'Проверено',
  all: 'Все группы',
};
type Category = keyof typeof categories;
function matches(g: Group, category: Category) {
  if (category === 'all') return true;
  if (g.reviewed) return category === 'done';
  const trial = g.trials.length > 0 || !!g.warnings?.length;
  const referral = g.amount > 0;
  const promo = Object.keys(g.repeated).length > 0;
  return {
    trial,
    manual: !!g.manual,
    switch: !!g.transitions,
    referral,
    promo,
    done: false,
    queue: !!g.manual || trial || referral || promo || !!g.transitions,
  }[category];
}
function Cases({
  groups,
  preview,
  review,
}: {
  groups: Group[];
  preview: (a: Action) => void;
  review: (g: Group) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Category>('queue');
  const [limit, setLimit] = useState(15);
  const search = query.trim().toLowerCase();
  const found = search
    ? groups.filter((g) =>
        [g.device, ...g.accounts.flatMap((a) => [a.name, a.id, ...a.codes])]
          .join(' ')
          .toLowerCase()
          .includes(search),
      )
    : groups;
  const visible = found.filter((g) => matches(g, filter));
  const trials = visible.filter((g) => matches(g, 'trial') && g.trials.length > 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(categories) as Category[]).map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={filter === k}
            className="rounded-xl border border-dark-700 px-3 py-2 text-sm text-dark-200 aria-pressed:border-accent-500 aria-pressed:bg-accent-500/10 aria-pressed:text-accent-400"
            onClick={() => {
              setFilter(k);
              setLimit(15);
            }}
          >
            {categories[k]}{' '}
            <span className="ml-1 tabular-nums opacity-75">
              {found.filter((g) => matches(g, k)).length}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1">
          <LuSearch className="absolute left-3 top-3.5 text-dark-400" />
          <input
            className="input w-full pl-9"
            placeholder="ID, имя, промокод или HWID"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(15);
            }}
          />
        </label>
        {(filter === 'trial' || filter === 'queue') && trials.length > 0 && (
          <button
            type="button"
            className={secondary}
            onClick={() => preview({ kind: 'warn', selection: trials.map((g) => g.key) })}
          >
            <LuMail />
            Триалы · предупредить по выборке ({trials.length})
          </button>
        )}
      </div>
      <p className="text-sm text-dark-300">
        Показано {Math.min(limit, visible.length)} из {visible.length}. Сначала крупные начисления
        внутри группы. Совпадение устройства само по себе не доказывает нарушение.
      </p>
      {visible.length === 0 && (
        <p className="card py-8 text-center text-dark-300">
          {search ? 'По запросу ничего не найдено' : 'В этой категории пока нет групп'}
        </p>
      )}
      {visible.slice(0, limit).map((g) => (
        <details key={g.key} className="card group">
          <summary className="cursor-pointer text-dark-100">
            <b className="font-mono">{g.device}</b> · {g.accounts.length} акк.
            {g.reviewed && <span className="ml-2 text-dark-300">✓ Проверено</span>}
            {g.amount > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 text-warning-400">
                <LuLink />
                Начислено {rub(g.amount)}
              </span>
            )}
            {!!g.manual && (
              <span className="ml-2 text-warning-400">Ручная проверка · {g.manual}</span>
            )}
            {!!g.transitions && (
              <span className="ml-2 text-warning-400">Платная → триал · {g.transitions}</span>
            )}
            {!!g.warnings?.length && (
              <span className="ml-2 text-warning-400">До порога · {g.warnings.length}</span>
            )}
            {g.trials.length > 0 && (
              <span className="ml-2 text-error-400">Триалы · {g.trials.length}</span>
            )}
            {Object.entries(g.repeated).map(([code, ids]) => (
              <span key={code} className="ml-2 text-accent-400">
                {code} · {ids.length} акк.
              </span>
            ))}
          </summary>
          {g.unknown && (
            <p className="mt-2 text-sm text-dark-400">
              Часть аккаунтов не распознана. Блокировка недоступна.
            </p>
          )}
          {g.accounts.map((a) => (
            <div
              key={a.id}
              className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dark-700 pt-4 text-sm"
            >
              <div className="min-w-0 space-y-1 break-words">
                <Link to={`/admin/users/${a.id}`} className="font-medium text-accent-400">
                  {a.account_rank === null
                    ? 'Вне подсчёта'
                    : 'Аккаунт №' + (a.account_rank ?? a.rank)}{' '}
                  · {a.name} · #{a.id}
                </Link>
                <p className="text-dark-300">
                  {date(a.created)} МСК {a.telegram && ' · Telegram'} {a.email && ' · Email'}
                </p>
                {a.status === 'blocked' && <p className="text-error-400">Аккаунт заблокирован</p>}
                {a.subscription && (
                  <p className="text-dark-100">
                    {a.subscription.label}
                    {a.subscription.end && ' ' + date(a.subscription.end) + ' МСК'}
                  </p>
                )}
                {a.extensions?.map((e) => (
                  <div key={e.subscription_id} className="my-2 border-l-2 border-warning-400 pl-3">
                    <p className="text-warning-400">
                      {e.reason} · #{e.subscription_id}
                    </p>
                    {e.expected && <p>По условиям до {date(e.expected)} МСК</p>}
                    <p>Фактически до {date(e.end)} МСК</p>
                    <p className="text-dark-300">
                      Сверьте оплату и историю подписки перед решением.
                    </p>
                  </div>
                ))}
                {a.transition && (
                  <p className="text-warning-400">
                    Платная → триал · у{' '}
                    <Link className="underline" to={`/admin/users/${a.transition.source}`}>
                      #{a.transition.source}
                    </Link>{' '}
                    подписка истекла {date(a.transition.ended)} МСК
                  </p>
                )}
                <p className={a.eligible ? 'text-error-400' : 'text-dark-300'}>
                  {a.reason
                    ? 'Без автоблокировки · ' + a.reason
                    : a.eligible
                      ? 'Кандидат на блокировку'
                      : a.warn_due
                        ? 'Ступень предупреждения'
                        : 'До порога'}
                </p>
                {a.inviter && (
                  <p className={a.linked ? 'text-warning-400' : ''}>
                    Пригласил #{a.inviter}
                    {a.linked && ' · тот же HWID'}
                  </p>
                )}
                {a.earned > 0 && <p>Начислено в группе · {rub(a.earned)}</p>}
                {a.codes.length > 0 && <p>Промокоды · {a.codes.join(', ')}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {!g.reviewed && a.contact && a.earned > 0 && (
                  <button
                    type="button"
                    className={small}
                    onClick={() => preview({ kind: 'referral', group: g.key, target: a.id })}
                  >
                    Предупредить за рефералов
                  </button>
                )}
                {!g.reviewed && a.contact && a.eligible && (
                  <button
                    type="button"
                    className={small}
                    onClick={() => preview({ kind: 'warn', group: g.key, target: a.id })}
                  >
                    Предупредить о триале
                  </button>
                )}
                {!g.reviewed && a.eligible && (
                  <button
                    type="button"
                    className={danger}
                    onClick={() => preview({ kind: 'block', group: g.key, target: a.id })}
                  >
                    Блокировать
                  </button>
                )}
              </div>
            </div>
          ))}
          {g.rewards.map((r) => (
            <div
              key={r.id}
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-dark-900/50 p-3 text-sm"
            >
              <span>
                {r.source ? 'Платёж #' + r.source : 'Без ID платежа · отмена недоступна'} · #
                {r.friend} → #{r.owner} · {rub(r.amount)}
              </span>
              {r.source && !g.reviewed && (
                <button
                  type="button"
                  className={danger}
                  onClick={() => preview({ kind: 'reverse', group: g.key, target: r.id })}
                >
                  Отменить начисление
                </button>
              )}
            </div>
          ))}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {matches(g, 'trial') && (
              <button
                type="button"
                className={secondary}
                onClick={() => preview({ kind: 'warn', group: g.key })}
              >
                Триалы · предупредить группу
              </button>
            )}
            {(g.reviewed || matches(g, 'queue')) && (
              <button type="button" className={secondary} onClick={() => review(g)}>
                {g.reviewed ? 'Вернуть на проверку' : '✓ Проверено'}
              </button>
            )}
            {matches(g, 'queue') && (
              <span className="text-xs text-dark-300">
                До изменения признаков группа не участвует в рассылках и автоблокировке.
              </span>
            )}
          </div>
        </details>
      ))}
      {visible.length > limit && (
        <button type="button" className={secondary} onClick={() => setLimit(limit + 15)}>
          Показать ещё
        </button>
      )}
    </div>
  );
}
export default function HwidGuard() {
  const info = useQuery({
    queryKey: ['admin-hwid-guard'],
    queryFn: async () => (await apiClient.get<Info>(base)).data,
    refetchOnWindowFocus: false,
    staleTime: 0,
    gcTime: 0,
  });
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [tab, setTab] = useState('cases');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState<Preview | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const data = info.data;
  if (!data)
    return (
      <div className="card">
        {info.isError ? 'Не удалось получить настройки HWID' : 'Загрузка…'}
      </div>
    );
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setNote('');
    try {
      await fn();
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
      setNote(
        typeof detail === 'string'
          ? detail
          : 'Не удалось выполнить действие. Проверьте настройки и журнал.',
      );
    } finally {
      setBusy(false);
    }
  };
  const scan = () =>
    run(async () => {
      const report = (
        await apiClient.post<Info & { groups: Group[] }>(`${base}/scan`, null, { timeout: 120000 })
      ).data;
      if (report.version !== data.version) await info.refetch();
      setGroups(report.groups);
    });
  const preview = (action: Action) =>
    run(async () => {
      const result = (
        await apiClient.post<Preview>(
          `${base}/preview`,
          { ...action, version: data.version },
          { timeout: 120000 },
        )
      ).data;
      setPending(result);
      dialog.current?.showModal();
    });
  const confirm = () =>
    run(async () => {
      if (!pending) return;
      dialog.current?.close();
      setPending(null);
      const result = await apiClient.post<{ result: string }>(
        `${base}/confirm/${pending.token}`,
        null,
        { timeout: 300000 },
      );
      setNote(result.data.result);
      setGroups(null);
      await info.refetch();
    });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold text-dark-50">
            <LuShield className="text-accent-400" />
            Совпадения HWID
          </h2>
          <p className="mt-1 text-sm text-dark-300">
            {modes[data.policy.mode]} · с аккаунта №{data.policy.threshold}{' '}
            {data.last_scan && ` · Фоновая проверка ${date(data.last_scan)} МСК`}
          </p>
        </div>
        <button
          type="button"
          className="btn-primary inline-flex items-center gap-2"
          disabled={busy}
          onClick={() => {
            setTab('cases');
            void scan();
          }}
        >
          <LuScanLine />
          Проверить сейчас
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['cases', 'Аккаунты', LuScanLine],
            ['settings', 'Правила и тексты', LuSettings2],
            ['history', 'Журнал', LuHistory],
          ] as const
        ).map(([v, n, Icon]) => (
          <button
            key={v}
            type="button"
            disabled={busy}
            aria-pressed={tab === v}
            onClick={() => {
              setTab(v);
              if (v === 'history') void info.refetch();
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm ${tab === v ? 'bg-accent-500/15 text-accent-400' : 'text-dark-300'}`}
          >
            <Icon />
            {n}
          </button>
        ))}
      </div>
      {busy && (
        <p role="status" className="text-sm text-accent-400">
          Выполняется запрос…
        </p>
      )}
      {note && (
        <p role="status" className="card text-sm">
          {note}
        </p>
      )}
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        {tab === 'cases' &&
          (groups === null ? (
            <div className="card py-10 text-center text-dark-300">
              Запустите проверку, чтобы увидеть общие устройства, промокоды и начисления. Проверка
              никого не блокирует.
            </div>
          ) : (
            <Cases
              groups={groups}
              preview={preview}
              review={(g) =>
                run(async () => {
                  await apiClient.post(base + '/review', {
                    group: g.key,
                    marker: g.marker,
                    reviewed: !g.reviewed,
                  });
                  setGroups(
                    (current) =>
                      current?.map((item) =>
                        item.key === g.key ? { ...item, reviewed: !item.reviewed } : item,
                      ) ?? null,
                  );
                  await info.refetch();
                })
              }
            />
          ))}
        {tab === 'settings' && <Settings key={data.version} policy={data.policy} save={preview} />}
        {tab === 'history' && (
          <div className="card divide-y divide-dark-700">
            {data.events.length === 0
              ? 'Записей пока нет'
              : data.events.map((e) => (
                  <div key={e.at} className="py-3 text-sm">
                    <p className="text-xs text-dark-400">{date(e.at)} МСК</p>
                    {e.text}
                  </div>
                ))}
          </div>
        )}
      </fieldset>
      <dialog
        ref={dialog}
        onClose={() => setPending(null)}
        className="m-auto max-h-[85dvh] w-[94vw] max-w-lg space-y-4 overflow-auto rounded-2xl border border-dark-700 bg-dark-900 p-5 text-dark-100 backdrop:bg-black/70"
      >
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <LuTriangleAlert className="text-warning-400" />
          Подтверждение
        </h3>
        {pending && (
          <>
            <p className="whitespace-pre-wrap break-words text-sm">{pending.text}</p>
            {pending.messages && <NoticePreview messages={pending.messages} />}
            {pending.blocks.length > 0 && (
              <p className="text-sm text-error-400">Блокировка · {pending.blocks.join(', ')}</p>
            )}
            {pending.ids.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer">ID получателей</summary>
                {pending.ids.join(', ')}
              </details>
            )}
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={secondary} onClick={() => dialog.current?.close()}>
            Отмена
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !pending}
            onClick={confirm}
          >
            Подтвердить
          </button>
        </div>
      </dialog>
    </div>
  );
}
