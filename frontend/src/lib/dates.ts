import { format, parse } from 'date-fns';

/** All app dates are local wall-clock strings: 'YYYY-MM-DD', 'HH:MM', 'YYYY-MM-DDTHH:MM'. */

export const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
export const hm = (d: Date) => format(d, 'HH:mm');
export const ymdhm = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm");

export const fromYmd = (s: string) => parse(s, 'yyyy-MM-dd', new Date());
export const fromYmdhm = (s: string) => parse(s, "yyyy-MM-dd'T'HH:mm", new Date());
export const fromHm = (s: string, base = new Date()) => parse(s, 'HH:mm', base);

export const today = () => ymd(new Date());

export const timeLabel = (localDateTime: string) => format(fromYmdhm(localDateTime), 'h:mm a');
export const hmLabel = (hhmm: string) => format(fromHm(hhmm), 'h:mm a');

export function dayLabel(s: string): string {
  const t = today();
  const d = fromYmd(s);
  const tomorrow = ymd(new Date(Date.now() + 86400000));
  const yesterday = ymd(new Date(Date.now() - 86400000));
  if (s === t) return 'Today';
  if (s === tomorrow) return 'Tomorrow';
  if (s === yesterday) return 'Yesterday';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return format(d, sameYear ? 'EEE, MMM d' : 'EEE, MMM d, yyyy');
}

export const REMINDERS: { value: number | null; label: string }[] = [
  { value: null, label: 'None' },
  { value: 0, label: 'At time' },
  { value: 15, label: '15 min' },
  { value: 60, label: '1 hour' },
  { value: 1440, label: '1 day' },
];

export const RECURRENCES = [
  { value: 'none', label: 'Once' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
] as const;
