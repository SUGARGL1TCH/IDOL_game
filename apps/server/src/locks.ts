const activeTicks = new Map<string, number>();

/** Single-process tick lock with a 30-second safety expiry. */
export function acquireWorldTickLock(worldId: string): boolean {
  const now = Date.now();
  const current = activeTicks.get(worldId);
  if (current && current > now) return false;
  activeTicks.set(worldId, now + 30_000);
  return true;
}

export function releaseWorldTickLock(worldId: string): void {
  activeTicks.delete(worldId);
}
