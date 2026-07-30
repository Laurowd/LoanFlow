export const loanBusinessTimeZone = 'America/Fortaleza';

interface CivilDateParts {
  year: number;
  month: number;
  day: number;
}

function civilDateParts(date: Date, timeZone = loanBusinessTimeZone): CivilDateParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function formatCivilDate({ year, month, day }: CivilDateParts) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function toBusinessCivilDate(date: Date) {
  return formatCivilDate(civilDateParts(date));
}

export function addMonthsToBusinessCivilDate(date: Date, months: number) {
  const current = civilDateParts(date);
  const targetMonthIndex = current.year * 12 + current.month - 1 + months;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = (targetMonthIndex % 12) + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();

  return formatCivilDate({
    year: targetYear,
    month: targetMonth,
    day: Math.min(current.day, lastDay),
  });
}
