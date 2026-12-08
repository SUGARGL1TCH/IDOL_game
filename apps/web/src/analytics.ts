export type AnalyticsEvent = 'app_open' | 'company_created' | 'week_advanced' | 'award_viewed';

let appOpenSent = false;

/**
 * Privacy-respecting, first-party analytics.
 * Only an event name is sent; no user, world, cookie, IP or session data is stored.
 */
export function trackEvent(event: AnalyticsEvent, once = false): void {
  if (once && event === 'app_open') {
    if (appOpenSent) return;
    appOpenSent = true;
  }
  void fetch('/api/analytics/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => undefined);
}
