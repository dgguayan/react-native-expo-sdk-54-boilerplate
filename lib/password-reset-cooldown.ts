export const DEFAULT_PASSWORD_RESET_COOLDOWN_SECONDS = 60;

const MAX_TRACKED_EMAILS = 50;
const MAX_COOLDOWN_SECONDS = 86_400;

export function normalizeRecoveryEmail(email: string): string {
  return email.trim().toLocaleLowerCase();
}

export function parseRetryAfterSeconds(message: string): number | null {
  const match = message.match(/(\d+)\s*(seconds?|minutes?)\b/i);
  if (!match) return null;

  const amount = Number.parseInt(match[1], 10);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const multiplier = match[2].toLocaleLowerCase().startsWith("minute")
    ? 60
    : 1;
  return Math.min(amount * multiplier, MAX_COOLDOWN_SECONDS);
}

export class PasswordResetCooldownRegistry {
  private readonly expirations = new Map<string, number>();

  clear(): void {
    this.expirations.clear();
  }

  getRemainingSeconds(email: string, now = Date.now()): number {
    const key = normalizeRecoveryEmail(email);
    const expiresAt = this.expirations.get(key);
    if (!expiresAt) return 0;

    const remaining = Math.ceil((expiresAt - now) / 1_000);
    if (remaining <= 0) {
      this.expirations.delete(key);
      return 0;
    }
    return remaining;
  }

  start(
    email: string,
    seconds = DEFAULT_PASSWORD_RESET_COOLDOWN_SECONDS,
    now = Date.now(),
  ): void {
    this.prune(now);
    const key = normalizeRecoveryEmail(email);
    if (!key) return;

    if (!this.expirations.has(key) && this.expirations.size >= MAX_TRACKED_EMAILS) {
      const oldestKey = this.expirations.keys().next().value;
      if (oldestKey) this.expirations.delete(oldestKey);
    }

    const normalizedSeconds = Math.min(
      Math.max(1, Math.ceil(seconds)),
      MAX_COOLDOWN_SECONDS,
    );
    this.expirations.set(key, now + normalizedSeconds * 1_000);
  }

  private prune(now: number): void {
    this.expirations.forEach((expiresAt, email) => {
      if (expiresAt <= now) this.expirations.delete(email);
    });
  }
}
