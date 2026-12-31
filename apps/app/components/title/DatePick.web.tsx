import { useTheme } from '@/components/ui';

/** The browser's own date field, see DatePick.tsx. */
export function DatePick({ value, max, onChange }: { value: string; max: string; onChange: (day: string) => void; onCancel: () => void }) {
  const t = useTheme();
  return (
    <input
      type="date"
      aria-label="Date"
      value={value}
      max={max}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      style={{ height: 48, borderRadius: 16, border: `1px solid ${t.border}`, background: t.surface2, color: t.text, colorScheme: t.mode, font: '500 16px Manrope_500Medium, sans-serif', padding: '0 14px' }}
    />
  );
}
