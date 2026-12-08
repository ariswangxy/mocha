import { format } from 'date-fns';
import { colors, fonts, radius, type } from '@/theme';

/** Web build: the browser's own date/time input, styled to sit quietly in a form row. */
export function DateTimeField({ value, mode, onChange }: { value: Date; mode: 'date' | 'time'; onChange: (d: Date) => void }) {
  return (
    <input
      type={mode}
      step={mode === 'time' ? 300 : undefined}
      value={mode === 'date' ? format(value, 'yyyy-MM-dd') : format(value, 'HH:mm')}
      onChange={(e) => {
        const v = e.currentTarget.value;
        if (!v) return;
        const next = new Date(value);
        if (mode === 'date') {
          const [y, m, d] = v.split('-').map(Number);
          next.setFullYear(y, m - 1, d);
        } else {
          const [h, min] = v.split(':').map(Number);
          next.setHours(h, min, 0, 0);
        }
        onChange(next);
      }}
      style={{
        fontFamily: fonts.sans,
        fontSize: type.body.fontSize,
        // Tailwind's preflight makes inputs inherit the page's line height; keep the browser's own.
        lineHeight: 'normal',
        color: colors.ink,
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: radius.field,
        padding: '7px 10px',
        minHeight: 38,
        colorScheme: 'light',
      }}
    />
  );
}
