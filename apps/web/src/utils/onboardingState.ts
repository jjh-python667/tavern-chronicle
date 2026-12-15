import { safeLocalGet, safeLocalSet } from './safeStorage';

const ONBOARDING_SEEN_KEY = 'tavern_welcome_hall_seen_v2';

export function hasSeenOnboarding(): boolean {
  return safeLocalGet(ONBOARDING_SEEN_KEY) === '1';
}

export function markOnboardingSeen(): void {
  safeLocalSet(ONBOARDING_SEEN_KEY, '1');
}
