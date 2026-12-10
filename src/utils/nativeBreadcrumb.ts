/** Light native breadcrumb for SMS / permission debugging (Android logcat). */
export function nativeBreadcrumb(tag: string, message: string, data?: Record<string, unknown>): void {
  const line = `[GodClub/${tag}] ${message}${data ? ' ' + JSON.stringify(data) : ''}`;
  try {
    const bridge = (window as unknown as { GodClubAndroid?: { log?: (s: string) => void } }).GodClubAndroid;
    if (bridge && typeof bridge.log === 'function') {
      bridge.log(line);
      return;
    }
  } catch {
    /* ignore */
  }
  if (typeof console !== 'undefined') {
    console.info(line);
  }
}
