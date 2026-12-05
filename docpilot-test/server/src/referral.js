import crypto from 'node:crypto';

export const REFERRAL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const REFERRAL_CODE_LENGTH = 6;
export const REFERRAL_BONUS_CREDITS = 5;
export const MAX_REFERRER_REWARDS = 20;

export function generateReferralCode(existingUsers = []) {
  const used = new Set(existingUsers.map((u) => u.referralCode).filter(Boolean));
  while (true) {
    let code = '';
    for (let i = 0; i < REFERRAL_CODE_LENGTH; i++) {
      code += REFERRAL_ALPHABET[crypto.randomInt(REFERRAL_ALPHABET.length)];
    }
    if (!used.has(code)) return code;
  }
}

export function ensureUserReferralCodes(db) {
  if (!Array.isArray(db?.users)) return false;
  let changed = false;
  for (const user of db.users) {
    if (!user.referralCode) {
      user.referralCode = generateReferralCode(db.users);
      changed = true;
    }
  }
  return changed;
}
