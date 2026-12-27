const day = (date: Date) => Math.floor(date.getTime() / 86_400_000);

export function activeWindow(now: Date) {
  return { isActive: true, startsAt: { lte: now }, endsAt: { gt: now } };
}

export function visibleStreak(
  last: Date | undefined,
  streak: number,
  now = new Date(),
) {
  return last && day(now) - day(last) <= 1 ? streak : 0;
}

export function nextStudyDay(
  last: Date | undefined,
  streak: number,
  now: Date,
) {
  const continues = !!last && day(now) - day(last) === 1;
  return {
    days: continues ? streak + 1 : visibleStreak(last, streak, now) || 1,
    continues,
  };
}
