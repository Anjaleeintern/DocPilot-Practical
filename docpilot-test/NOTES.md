# DocPilot – Notes

## Part A – Bug Fixes

1. Fixed the credit issue. Users cannot run tools when they have zero credits.
2. Fixed the expired plan issue. Expired plans are no longer treated as active.
3. Fixed the payment issue. The same payment cannot add credits more than once.
4. Fixed the job history issue. The latest jobs now appear first.
5. Fixed the dashboard credit issue. Credits update immediately after a successful tool run.

## Part B – Referral Feature

1. Created a unique 6-character referral code for every user.
2. Added referral code support during signup.
3. New users get 5 extra credits when they use a valid referral code.
4. The person who shares the code also gets 5 credits.
5. A referrer can get rewards for a maximum of 20 users.
6. New users can also share their own referral codes.
7. Added support for both `referralCode` and the old Android `ref` field.
8. Added a referral code and Copy button to the dashboard.
9. Added tests for referral codes, rewards, invalid codes and reward limits.

## Part B – Referral Security Thoughts

### 1. Fake Accounts
Users may create fake accounts to earn extra credits.

**Solution:** Verify email addresses and limit repeated signups.

### 2. Self-Referral
A user may use their own referral code with another email.

**Solution:** Check user details and block suspicious self-referrals.

### 3. Bot Signups
Bots may create many accounts to get free credits.

**Solution:** Add CAPTCHA and signup request limits.

### 4. Referral Code Guessing
Someone may try many random codes to find a valid code.

**Solution:** Limit failed attempts and temporarily block repeated requests.

### 5. Fake Referral Rewards
Users may create accounts only to collect referral credits.

**Solution:** Give the referrer bonus after the new user verifies their email or completes their first successful PDF task.

### 6. Multiple Referral Use
A new user may try to change or use another referral code after signup.

**Solution:** Allow a referral code only during signup. Do not allow users to change it later.

### 7. Referral Reward History
It may be difficult to check who received referral credits.

**Solution:** Keep a record of the referrer, new user and credits given for every successful referral.

### 8. Frontend Credit Changes
A user may try to change credits from the browser.

**Solution:** Give referral credits only from the backend after checking all referral rules.

## Part C – Security Review

