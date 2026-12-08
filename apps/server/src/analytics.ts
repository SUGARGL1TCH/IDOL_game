import { prisma } from './db';

/**
 * Privacy-respecting analytics: aggregate daily counters only.
 * No user identifiers, cookies, IPs or payloads are stored.
 */
export async function recordAnalytics(event: string): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  await prisma.analyticsDaily.upsert({
    where: { day_event: { day, event } },
    update: { count: { increment: 1 } },
    create: { day, event, count: 1 },
  });
}
