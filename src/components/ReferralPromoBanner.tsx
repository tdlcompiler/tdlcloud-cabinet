import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { LuGift, LuSnowflake } from 'react-icons/lu';
import { ChevronRightIcon, XIcon } from './icons';
import type { ReferralPromo } from '../types';
import { safeLocal } from '../utils/safeStorage';

function WinterSky() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 960 260"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <pattern id="promo-snow" width="147" height="96" patternUnits="userSpaceOnUse">
          <g fill="#e1ffff">
            <circle cx="18" cy="12" r="1.6" opacity=".6" />
            <circle cx="73" cy="45" r="1" opacity=".5" />
            <circle cx="130" cy="23" r=".8" />
            <circle cx="45" cy="84" r="1" opacity=".32" />
            <path d="M108 66l1 4 4 1-4 1-1 4-1-4-4-1 4-1z" opacity=".7" />
          </g>
        </pattern>
        <path id="promo-fir" d="M0 0l-10 23 5-2-12 21 9-3-15 24h46L8 39l9 3L5 21l5 2z" />
      </defs>
      <path d="M0 233Q220 274 440 218T960 182V260H0Z" fill="#6ce8ed" opacity=".13" />
      <path d="M0 244Q330 190 535 233T960 216V260H0Z" fill="#94f9fa" opacity=".16" />
      <g fill="#06253c">
        {[8, 48, 80, 330, 372, 414, 451, 486, 529, 760, 803, 844, 890, 943].map((x, i) => (
          <use
            key={x}
            href="#promo-fir"
            transform={`translate(${x} 263) scale(${[1, 0.64, 0.4, 0.55, 0.95, 1.34, 0.8][i % 7]}) translate(0 -63)`}
          />
        ))}
      </g>
      <path d="M0 249Q210 270 390 244T720 246T960 229V260H0Z" fill="#031e33" />
      <path opacity=".6" fill="url(#promo-snow)" d="M0 0h960v260H0z" />
    </svg>
  );
}

function Countdown({ end }: { end: number }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((end - now) / 1000));
  return (
    <div
      role="timer"
      aria-label={t('referral.promoLeft')}
      className="flex items-start gap-1.5"
      dir="ltr"
    >
      {[86400, 3600, 60, 1].map((unit, i) => (
        <div key={unit} className="flex items-start gap-1.5">
          {i > 0 && (
            <span className="pt-1.5 text-xl text-cyan-100/70" aria-hidden="true">
              :
            </span>
          )}
          <div className="text-center">
            <div className="min-w-11 rounded-xl border border-white/25 bg-slate-950/40 bg-gradient-to-b from-white/15 to-transparent px-1.5 py-2 text-2xl font-bold leading-none tabular-nums text-white shadow-lg backdrop-blur-md sm:min-w-12 sm:text-3xl">
              {String(Math.floor(seconds / unit) % [Infinity, 24, 60, 60][i]).padStart(2, '0')}
            </div>
            <div className="mt-1 text-[11px] font-medium text-white [text-shadow:0_1px_3px_#092844]">
              {t(
                [
                  'referral.promoDays',
                  'referral.promoHours',
                  'referral.promoMinutes',
                  'referral.promoSeconds',
                ][i],
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ReferralPromoBanner({
  promo,
  compact = false,
}: {
  promo?: ReferralPromo | null;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [dismissed, setDismissed] = useState(() => safeLocal.getItem('referral-promo-dismissed'));
  const [now, setNow] = useState(Date.now);
  const start = Date.parse(promo?.starts_at ?? '');
  const end = Date.parse(promo?.ends_at ?? '');
  useEffect(() => {
    const next = now < start ? start : end;
    if (!(next > now)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(next - now, 2147483647));
    return () => window.clearTimeout(timer);
  }, [start, end, now]);
  if (!promo || !(start <= now && now < end) || (compact && dismissed === promo.ends_at))
    return null;
  const price = (amount: number) =>
    new Intl.NumberFormat(i18n.language, {
      style: 'currency',
      currency: 'RUB',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount / 100);
  const date = new Date(end - 1000).toLocaleString(i18n.language, {
    timeZone: 'Europe/Moscow',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return (
    <section
      className="relative isolate overflow-hidden rounded-3xl border border-cyan-200/20 text-white shadow-lg"
      style={{
        background:
          'radial-gradient(ellipse at 82% 110%, #43d5bb 0%, transparent 54%), linear-gradient(125deg,#0b1936 10%,#13436a 51%,#09616d 66%,#102b52 95%)',
      }}
    >
      <WinterSky />
      <LuSnowflake
        aria-hidden
        className="absolute -end-6 -top-5 size-32 rotate-12 text-cyan-50/10"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 pb-8 pt-5 sm:px-7 sm:pt-6">
        <div className="max-w-md flex-[1_1_260px]">
          <h2 className="flex items-center gap-2 pe-5 text-lg font-bold text-white sm:text-xl">
            <LuGift aria-hidden className="size-5 shrink-0 text-amber-200" />
            {t('referral.promoTitle')}
          </h2>
          <div className="my-2 flex flex-wrap items-baseline gap-3">
            <strong className="text-4xl font-extrabold tracking-tight text-amber-200 sm:text-5xl">
              {price(promo.inviter_bonus_kopeks)}
            </strong>
            <s className="text-xl font-medium text-cyan-50/75">{price(promo.base_bonus_kopeks)}</s>
            {!!promo.first_commission_percent && (
              <span className="self-center rounded-full border border-teal-100/30 bg-teal-200/15 px-2.5 py-1 text-sm font-bold text-teal-100">
                + {promo.first_commission_percent}%
              </span>
            )}
          </div>
          <p className="text-sm leading-5 text-cyan-50">
            {t('referral.promoDetails', { minimum: price(promo.min_topup_kopeks) })}
          </p>
          {!compact && (
            <p className="mt-1 text-sm font-semibold text-amber-100">
              {t('referral.promoUnlimited')}
            </p>
          )}
        </div>
        <div className="mx-auto flex flex-col items-center gap-2 sm:me-4">
          <p className="text-xs font-medium text-cyan-50">{t('referral.promoUntil', { date })}</p>
          <Countdown end={end} />
          {compact && (
            <Link
              to="/referral"
              className="mt-1 flex w-full items-center justify-center gap-1 rounded-xl bg-amber-200 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-md transition hover:bg-amber-100"
            >
              {t('referral.promoInvite')}
              <ChevronRightIcon className="size-4 rtl:rotate-180" />
            </Link>
          )}
        </div>
      </div>
      {compact && (
        <button
          type="button"
          className="absolute end-1 top-1 grid size-10 place-items-center rounded-full text-white/85 hover:bg-white/10"
          aria-label={t('common.close')}
          onClick={() => {
            safeLocal.setItem('referral-promo-dismissed', promo.ends_at);
            setDismissed(promo.ends_at);
          }}
        >
          <XIcon className="size-4" />
        </button>
      )}
    </section>
  );
}
