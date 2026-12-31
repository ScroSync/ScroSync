import { Badge, Button, Card, Row, Txt } from '@/components/ui';

/** Our server ends a web plan after a lifetime purchase. Only the customer can cancel a store plan. */
export const lifetimeWarning = (provider: string | null | undefined) => (provider === 'DODO'
  ? 'Your current plan then stops at the end of the time you paid for.'
  : 'Lifetime does not stop your current plan. Cancel that plan too, or it keeps charging.');

export function PlanCard({ label, price, per, sub, note, warning, featured, badge, cta, busy, disabled, onPress }: {
  label: string; price: string; per?: string; sub?: string; note?: string; warning?: string; featured?: boolean; badge?: string;
  cta: string; busy?: boolean; disabled?: boolean; onPress: () => void;
}) {
  return (
    <Card tone={featured ? 'surface2' : 'surface'} className={featured ? 'border-[1.5px] border-accent' : 'border border-border'}>
      <Row className="items-center justify-between">
        <Txt variant="label" tone={featured ? 'link' : 'muted'}>{label}</Txt>
        {badge ? <Badge label={badge} /> : null}
      </Row>
      <Row className="items-baseline gap-1">
        <Txt variant="title">{price}</Txt>
        {per ? <Txt tone="muted" weight={600}>{per}</Txt> : null}
      </Row>
      {sub ? <Txt tone="text" weight={600}>{sub}</Txt> : null}
      {note ? <Txt variant="sub" tone="muted">{note}</Txt> : null}
      {warning ? <Txt variant="sub" tone="danger">{warning}</Txt> : null}
      <Button
        label={cta}
        kind={featured ? 'primary' : 'outline'}
        busy={busy}
        disabled={disabled}
        onPress={onPress}
        className="mt-2 self-stretch"
      />
    </Card>
  );
}
