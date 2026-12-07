/**
 * Web build: browsers can't schedule Mocha's local reminders (that needs the phone app),
 * so these are no-ops with the same shape as notifications.ts.
 */
export const remindersSupported = false;

export async function ensurePermission(_ask: boolean): Promise<boolean> {
  return false;
}

export async function syncNotifications(): Promise<void> {}

export async function clearNotifications(): Promise<void> {}
