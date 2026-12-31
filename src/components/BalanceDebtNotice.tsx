import { useTranslation } from 'react-i18next';
import { useCurrency } from '../hooks/useCurrency';

export function BalanceDebtNotice({ balanceRubles }: { balanceRubles: number }) {
  const { t } = useTranslation();
  const { formatAmount, currencySymbol } = useCurrency();
  if (balanceRubles >= 0) return null;

  return (
    <p className="mt-3 rounded-xl bg-warning-500/10 px-4 py-3 text-sm leading-relaxed text-dark-100">
      {t('balance.debtNotice', { debt: `${formatAmount(-balanceRubles)}\u00a0${currencySymbol}` })}
    </p>
  );
}
