import { useTranslation } from 'react-i18next';
import { LuCalendarClock, LuClock3, LuSend } from 'react-icons/lu';
import { DateField } from '../DateField';
import { moscowInput, moscowInstant, moscowLabel } from '../../utils/broadcastTime';

interface Props {
  value: string | null;
  onChange: (value: string | null) => void;
  editing: boolean;
  disabled: boolean;
  both: boolean;
}

export default function BroadcastTiming({ value, onChange, editing, disabled, both }: Props) {
  const { t } = useTranslation();
  const scheduled = value !== null;
  const [day, time] = (value ?? 'T').split('T');
  const instant = value && moscowInstant(value);
  return (
    <fieldset disabled={disabled} className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-dark-100">
          <LuClock3 className="size-5 text-accent-400" />
          {t('admin.broadcasts.plan.when')}
        </h2>
        {!editing && (
          <div className="flex rounded-xl border border-dark-700 bg-dark-900/50 p-1">
            {[false, true].map((later) => (
              <button
                type="button"
                key={String(later)}
                aria-pressed={scheduled === later}
                onClick={() => {
                  if (later !== scheduled)
                    onChange(later ? moscowInput(Date.now() + 3600000) : null);
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${scheduled === later ? 'bg-accent-500/15 text-accent-400' : 'text-dark-400 hover:text-dark-100'}`}
              >
                {later ? <LuCalendarClock /> : <LuSend />}
                {t(later ? 'admin.broadcasts.plan.later' : 'admin.broadcasts.plan.now')}
              </button>
            ))}
          </div>
        )}
      </div>
      {scheduled && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <span className="text-sm text-dark-300">{t('admin.broadcasts.plan.date')}</span>
              <DateField
                value={day}
                min={moscowInput(Date.now()).slice(0, 10)}
                ariaLabel={t('admin.broadcasts.plan.date')}
                onChange={(v) => onChange(`${v}T${time}`)}
              />
            </div>
            <label className="min-w-0 space-y-1.5 text-sm text-dark-300">
              <span>{t('admin.broadcasts.plan.time')}</span>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => onChange(`${day}T${e.target.value}`)}
                className="input w-full min-w-0"
              />
            </label>
          </div>
          {instant && Date.parse(instant) > Date.now() ? (
            <div className="flex gap-3 rounded-xl border border-accent-500/20 bg-accent-500/5 p-3">
              <LuCalendarClock className="mt-0.5 size-5 shrink-0 text-accent-400" />
              <div className="space-y-1">
                <p dir="ltr" className="text-sm font-semibold tabular-nums text-accent-400">
                  {moscowLabel(instant)}
                </p>
                <p className="text-xs leading-relaxed text-dark-300">
                  {t('admin.broadcasts.plan.hint')} {both && t('admin.broadcasts.plan.both')}
                </p>
              </div>
            </div>
          ) : (
            <p role="alert" className="text-sm text-error-400">
              {t('admin.broadcasts.plan.future')}
            </p>
          )}
        </>
      )}
    </fieldset>
  );
}
