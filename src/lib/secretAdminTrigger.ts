let recentClicks: number[] = [];

export function registerSecretAdminClick(
  nowMs: number = Date.now(),
  windowMs: number = 2000,
): boolean {
  recentClicks = recentClicks.filter((ts) => nowMs - ts < windowMs);
  recentClicks.push(nowMs);
  if (recentClicks.length >= 3) {
    recentClicks = [];
    return true;
  }
  return false;
}

export function resetSecretAdminClicks(): void {
  recentClicks = [];
}
