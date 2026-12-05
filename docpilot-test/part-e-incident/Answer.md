# Part E – Production Incident

## 1. What exactly is the cause?

The teammate changed the Firestore rules and deployed them directly to production. Because of this change, only admins could read bookings. Normal users could not access their own bookings, so they started getting permission errors.

## 2. What do you do in the first 15 minutes?

1. First, I will check the error logs to understand the problem.
2. I will check the latest Firestore rule changes.
3. I will inform my team about the issue.
4. I will fix the read permission for normal users.
5. I will test the fix with a normal user and an admin.
6. I will check if users can access their bookings again.

## 3. Write the correct rule.

I will allow admins to read all bookings and normal users to read only their own bookings.

```javascript
allow read: if request.auth != null &&
            (isAdmin() || resource.data.userId == request.auth.uid);
```

## 4. How do you confirm the fix worked?

I will test with three cases:

1. A normal user can see their own bookings.
2. A normal user cannot see another user's bookings.
3. An admin can see all bookings.

I will also check the logs for permission errors.

## 5. What message do you send to the support team / customers?

Hi Team,

We found the reason why users could not see their bookings. It was caused by a Firestore rule change. We have corrected the rule and tested booking access. Please ask affected users to reopen the app and check their bookings. We will continue monitoring the issue.

## 6. What will you change so this never happens again?

In the future, I will not allow direct deployment of security rules without testing.

1. First, I will test new rules locally using Firebase Emulator.
2. Then, I will test them in a staging environment.
3. Another developer will review the changes.
4. After approval, I will deploy them to production.
5. After deployment, I will check logs and test booking access.
6. I will keep the previous working rules ready in case rollback is needed.

**Tools I will use:**
- Firebase Emulator – for local testing.
- GitHub – to track code changes and review them.
- GitHub Actions – to run tests automatically.
- Firebase Console – to check production errors.

This will help us find problems before they affect users.