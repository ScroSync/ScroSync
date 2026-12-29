import { Icon } from './icon';

const VARIANTS = {
  primary: 'bg-accent text-onaccent shadow-[0_10px_30px_rgba(245,184,65,0.22)] hover:bg-[#ffc95a]',
  outline: 'border border-white/20 text-text hover:border-white/45 hover:bg-white/5',
};
const SIZES = { md: 'min-h-13 px-7 py-3 text-base', sm: 'min-h-11 px-5 py-2 text-[15px]' };

export function ButtonLink({ href, children, variant = 'primary', size = 'md', className = '' }: {
  href: string;
  children: React.ReactNode;
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={`inline-flex items-center justify-center rounded-full text-center font-bold sm:whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    >
      {children}
    </a>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
      {children}
    </a>
  );
}

export const card = 'rounded-[28px] border border-white/7 bg-linear-to-b from-[#1d1d22] to-[#151519] shadow-[0_10px_26px_rgba(0,0,0,0.35)]';

/** One question per row, the first one open. Works without scripts. */
export function Faq({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  return (
    <div className={`divide-y divide-white/7 px-5 sm:px-8 ${card}`}>
      {items.map(({ q, a }, i) => (
        <details key={q} className="faq group" open={i === 0}>
          <summary className="flex min-h-[74px] cursor-pointer list-none items-center justify-between gap-5 py-4 text-lg font-bold focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
            {q}
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/7 transition-[background-color,color,rotate] group-open:rotate-45 group-open:bg-accent group-open:text-onaccent motion-reduce:transition-none">
              <Icon name="plus" size={18} strokeWidth={2.4} />
            </span>
          </summary>
          <div className="max-w-[62ch] space-y-3 pb-7 leading-7 text-muted">{a}</div>
        </details>
      ))}
    </div>
  );
}
