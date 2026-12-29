import type { CSSProperties } from 'react';
import { PRICES } from '@/lib/site';

const ROWS = [
  { label: 'Every month', price: PRICES.monthly },
  { label: 'Every year', price: PRICES.annual, note: `Works out at ${PRICES.annual.perMonth} a month` },
  { label: 'Once, for life', price: PRICES.lifetime },
];

export function PriceList() {
  return (
    <dl className="space-y-3.5">
      {ROWS.map(({ label, price, note }, i) => (
        <div
          key={label}
          style={{ '--i': i } as CSSProperties}
          className={`pass price flex min-h-[104px] items-center justify-between gap-5 rounded-3xl border bg-linear-to-b px-6 py-5 sm:min-h-[118px] sm:px-8 ${
            note ? 'border-accent/55 from-[#2b2417] to-[#1c1811]' : 'border-white/7 from-[#1d1d22] to-[#151519]'
          }`}
        >
          <dt className="text-lg leading-7 font-bold sm:text-[21px]">
            {label}
            {note ? <span className="block text-[15px] font-semibold text-accent">{note}</span> : null}
          </dt>
          <dd className="flex shrink-0 flex-wrap items-baseline justify-end gap-x-6 text-4xl font-extrabold tracking-tight tabular-nums sm:text-[46px]">
            {price.usd}
            <span className="text-right text-base font-semibold tracking-normal text-muted sm:min-w-16 sm:text-[17px]">{price.inr}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
