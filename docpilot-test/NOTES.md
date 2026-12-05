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

### 1. Security Issues Found

I checked the backend code and found these security issues:

1. **Weak Tokens:** Users could create tokens using another user's ID.
2. **File Access:** Users could access another user's file details without a proper ownership check.
3. **Payment Security:** The payment webhook could accept requests without a signature.
4. **Login Protection:** There was no limit on incorrect password attempts.
5. **Logout Security:** Old tokens could still work after logout.
6. **Credit Security:** Multiple requests could use the same available credits at the same time.
7. **Security Logs:** Failed login attempts and suspicious requests were not properly recorded.

### 2. Security Fix Implemented

**Secure Authentication Tokens**

I fixed the token security issue.

Before this change, tokens only contained the user's ID in Base64 format. They did not have a signature or expiry time.

I made these changes:

1. Added HMAC-SHA256 to sign authentication tokens.
2. Added a default token expiry time of 24 hours.
3. Added signature checking before accepting a token.
4. Added token expiry checking.
5. Checked whether the user exists before allowing API access.
6. Invalid, expired, and modified tokens are now rejected.

### 3. Files Changed

- `server/src/auth.js` – Added secure token generation and verification.
- `server/src/config.js` – Added authentication secret and token expiry settings.
- `server/test/api.test.js` – Added authentication security tests.
- `NOTES.md` – Added security audit details.

### 4. Testing

I tested the authentication changes.

The tests checked:
1. Valid tokens are accepted.
2. Missing tokens are rejected.
3. Old unsigned tokens are rejected.
4. Invalid and modified tokens are rejected.
5. Expired tokens are rejected.
6. Tokens for users who do not exist are rejected.

**Test Results:**
- Backend tests: 14 passed, 0 failed.
- Frontend build: Passed.

### 5. Other Security Improvements

These issues were found during the audit but are not implemented yet:

1. Check file ownership before showing file details.
2. Reject payment requests with missing or invalid signatures.
3. Limit incorrect login attempts to prevent password attacks.
4. Add proper permissions for user and admin roles when admin features are needed.
5. Invalidate tokens after logout.
6. Protect credits from multiple requests at the same time.
7. Add security headers and allow only trusted frontend origins.
8. Validate user input before processing requests.
9. Add protection against fake signups and referral abuse.
10. Record failed logins and suspicious activities.

These improvements can be implemented in future updates to make the application more secure.


---

## Part D – Code Review

Reviewed the Kotlin Android and Flutter Firestore code.

- Found issues in fare and distance calculations.
- Identified problems with ride acceptance and repeated clicks.
- Found Firestore query and missing-data issues.
- Suggested safer Kotlin and Dart code.
- Explained a safe database field migration.

Answers are available in `part-d-code-review/ANSWERS.md`.

## Part E – Production Incident

Prepared an incident response for the Firestore booking permission issue.

- Identified the incorrect read permission as the main cause.
- Suggested restoring access to users' own bookings.
- Explained how to test user and admin access.
- Suggested testing rules before production deployment.

Answer is available in `part-e-incident/ANSWER.md`.

## Part C – Deployment Note

The new authentication system requires an `AUTH_SECRET` environment variable in production.

The default token expiry is 24 hours.

Old unsigned tokens will no longer work after this change. Existing users may need to log in again.

## Work Not Completed

Some security improvements are still pending:

- File ownership protection.
- Payment webhook signature validation.
- Login rate limiting.
- Server-side logout and token invalidation.
- Protection against simultaneous credit deductions.
- Security monitoring.

## Future Improvements

In future, I would focus on:

1. Complete the remaining security fixes.
2. Add more tests for payment and referral edge cases.
3. Improve error handling and input validation.
4. Add proper monitoring for suspicious activities.
5. Test the application with multiple users before production deployment.