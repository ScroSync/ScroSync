import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useTheme } from '@/components/ui';

const pad = (n: number) => String(n).padStart(2, '0');

/** The phone's own date picker. Days are "YYYY-MM-DD"; `onCancel` is the Cancel of Android's dialog. */
export function DatePick({ value, max, onChange, onCancel }: { value: string; max: string; onChange: (day: string) => void; onCancel: () => void }) {
  const t = useTheme();
  return (
    <DateTimePicker
      mode="date"
      display="inline"
      value={new Date(`${value}T12:00:00`)}
      maximumDate={new Date(`${max}T23:59:59`)}
      accentColor={t.accent}
      themeVariant={t.mode}
      onValueChange={(_, d) => onChange(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)}
      onDismiss={onCancel}
    />
  );
}
