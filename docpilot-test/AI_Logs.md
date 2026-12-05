# AI_LOG – DocPilot Practical Test

## 1. AI Tools Used

I used the following AI tools during this task:

- **Antigravity:** For code inspection, implementation, bug fixing and writing tests.
- **ChatGPT:** For understanding code, reviewing solutions and preparing documentation.

## 2. Important Prompts Used

### Prompt 1 – Part A: Bug Investigation

"Inspect the reported bugs in the application. Find the root cause, explain why they happen, fix them and add regression tests."

### Prompt 2 – Part B: Referral Feature

"Implement the referral system according to the requirements. Support both referralCode and the old Android ref field. Handle rewards, unique codes and the 20-user limit. Add tests."

### Prompt 3 – Part C: Security Review

"Review the backend code for security problems. Explain how each issue can be misused and identify the most serious issue to fix first."

### Prompt 4 – Part C: Authentication Security

"Implement signed and expiring authentication tokens using HMAC-SHA256. Check token signature, expiry and user existence. Add tests for invalid and expired tokens."

### Prompt 5 – Part D: Code Review

"Inspect the Kotlin Android and Flutter Firestore files. Explain the problems, answer all nine questions and suggest corrected code. Do not modify the original source files."

## 3. My Own Contribution

I personally checked the application behaviour and identified these issues:

1. **Pagination Issue:** I noticed that the latest job history was not appearing correctly on the first page. I investigated the pagination logic and identified the incorrect page offset.

2. **Instant Credit Update:** I noticed that credits were not updating immediately after running a tool. The updated credit value was not being reflected in the dashboard.

3. **Zero Credit Validation:** I checked the credit deduction logic and noticed that the condition allowed users with zero credits to run a tool. The validation needed to check whether credits were less than 1 instead of less than 0.

I used AI assistance for the implementation, code review and testing of these changes.

## 4. AI Suggestions That Were Wrong or Incomplete

### Example 1 – Decimal Amount Handling

While reviewing the Kotlin code, an AI suggestion used `.toInt()` for amount conversion.

I checked the example ₹85.50 and noticed that it would become 85, which removes the decimal value.

The corrected suggestion used `.roundToInt()` after converting the amount to Double.

### Example 2 – Security Fix Was Incomplete

The AI security review identified weak authentication tokens as a major issue.

After implementing the token fix, I checked the remaining findings and noticed that file ownership checks, payment signature validation and login rate limiting were still pending.

I documented these issues separately in NOTES.md instead of claiming they were fixed.

## 5. Testing and Verification

I checked the available test and build results after the changes.

- Backend tests: 14 passed, 0 failed.
- Frontend build: Passed.
- Authentication tests covered valid, missing, invalid, modified and expired tokens.

## 6. Use of AI

I used AI to save development time and understand unfamiliar code.

I also checked application behaviour, reviewed suggested solutions and identified issues that still needed attention.

I used AI for the Kotlin and Flutter code review because these were unfamiliar technologies to me.