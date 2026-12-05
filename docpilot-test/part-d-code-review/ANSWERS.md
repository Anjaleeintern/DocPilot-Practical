# Part D — Code Review Answers

## RideRules.kt (Kotlin / Android)

### 1. What does this code do?

This code reads ride details like fare, pickup distance and drop distance from a bike-taxi app. It checks the driver's conditions and automatically clicks Accept if all conditions match.

### 2. What does `shouldAccept` return?

Rules:
- Minimum fare = 60
- Maximum pickup distance = 2 km
- Minimum fare per km = 10

| Case | Input | Current Result | Expected Result | Reason |
|---|---|---|---|---|
| a | ₹1,250, 1.2 km, 40 km | False | True | The code reads 1 instead of 1250 because of the comma. |
| b | ₹90, 850 m, 6 km | False | True | The code converts 850 meters into 8.5 km instead of 0.85 km. |
| c | ₹70, 1 km, 0 km | True | False | Dividing by zero gives Infinity, so the ride is accepted incorrectly. |
| d | ₹80, 1.5 kms, 5 km | Crash | True | The code does not handle the "kms" format correctly. |

### 3. What problems did you find?

**In RideRules:**

- Comma issue: ₹1,250 is read as 1 instead of 1250.
- Decimal issue: ₹85.50 becomes 85.
- Meter issue: 850 meters becomes 8.5 km instead of 0.85 km.
- Invalid input: Empty or incorrect distance can crash the app.
- Zero distance: The code can accept a ride when drop distance is zero.

**In AcceptService:**

- It can crash if the current app screen is not available.
- It checks every app instead of checking only the ride app.
- It can click the wrong button if another text contains "Accept".
- It can click Accept multiple times for the same ride.
- If the ride app changes its screen IDs, reading ride details may fail.

### 4. How would you fix `parseAmount` and `parseKm`?

**Kotlin code:**

```kotlin
import kotlin.math.roundToInt

fun parseAmount(text: String): Int {
    val cleaned = text.replace(",", "").replace(Regex("[^0-9.]"), "")
    return cleaned.toDoubleOrNull()?.roundToInt() ?: 0
}

fun parseKm(text: String): Double {
    val t = text.lowercase().replace(",", "").trim()

    return when {
        t.endsWith("kms") ->
            t.removeSuffix("kms").trim().toDoubleOrNull() ?: Double.NaN

        t.endsWith("km") ->
            t.removeSuffix("km").trim().toDoubleOrNull() ?: Double.NaN

        t.endsWith("m") ->
            (t.removeSuffix("m").trim().toDoubleOrNull() ?: Double.NaN) / 1000.0

        else -> Double.NaN
    }
}
```

This code handles commas, decimals, kilometers and meters. It also avoids crashes when the input is invalid.

We should also reject zero or invalid drop distances in `shouldAccept()`:

```kotlin
if (pickup.isNaN() || drop.isNaN() || drop <= 0.0) return false
```

---

## listing_screen.dart (Flutter / Firestore)

### 5. Why is the hostel list empty?

The code searches for status `"Active"`, but the database stores `"active"` in lowercase.

Firestore checks uppercase and lowercase differently, so no records are found.

### 6. Why can the app crash after fixing Question 5?

The code expects all fields to have correct values, but some old database records are missing fields or have different number types.

Examples:

1. Old records do not have a `rating` field.
2. Some records store `rent` as 4500.0 instead of an integer.
3. Some old records may not have `title` or `status`.

These differences can cause a TypeError when the app reads the data.

### 7. What other problems did you find?

- No loading message while data is coming from Firestore.
- No proper message when the list is empty.
- No error handling for internet or database problems.
- The screen may crash if `setState()` runs after the user leaves it.
- It loads around 4,000 records together, which can make the app slow and increase database costs.
- Hostel items do not have proper click actions.
- Missing ratings may incorrectly appear as 0.0.

### 8. How would you fix `Listing.fromDoc`?

**Dart code:**

```dart
factory Listing.fromDoc(DocumentSnapshot doc) {
  final m = doc.data() as Map<String, dynamic>? ?? {};

  return Listing(
    id: doc.id,
    title: m['title']?.toString() ?? 'Untitled Hostel',
    rent: (m['rent'] as num?)?.round() ?? 0,
    status: m['status']?.toString() ?? '',
    rating: (m['rating'] as num?)?.toDouble() ?? 0.0,
  );
}
```

This code handles missing values and converts numbers into the correct types. So old records are less likely to crash the app.

### 9. How would you safely rename `rent` to `monthlyRent`?

I would do this in five steps:

1. **Update writing:** Save both `rent` and `monthlyRent` with the same value.
2. **Update old records:** Copy existing `rent` values into `monthlyRent` in the database.
3. **Update reading:** New app versions should read `monthlyRent` first and use `rent` if it is missing.
4. **Check old versions:** Make sure old app versions are no longer using the old field.
5. **Remove old field:** Remove `rent` only after confirming that no active app version needs it.

This way, old and new app versions can work during the migration without breaking existing data.