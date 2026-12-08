# Security Specification — HimalTrail Nepal

## 1. Data Invariants
1. **PII Isolation**: Private contact info (`emergencyContactPhone`, `bloodType`, `wearableDeviceName`, personal gear/permit state) lives strictly inside `/users/{userId}/private/{docId}` and is readable/writable ONLY by `request.auth.uid == userId`.
2. **Ownership & Identity Integrity**: Users cannot create or modify `routes`, `bookings`, `trail_reports`, or `sos_alerts` under another user's UID (`ownerId`, `userId`, or `authorId` must equal `request.auth.uid`).
3. **Immutable Audit Fields**: `createdAt` and owner IDs (`uid`, `ownerId`, `userId`, `authorId`) cannot be mutated after creation.
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on update must equal `request.time`.
5. **Terminal State Locking**: Once a `booking` reaches `status == 'cancelled'` or an `sos_alert` reaches `status == 'resolved'`, no further updates are permitted.
6. **Bounded Payloads**: All strings and arrays have strict max lengths (`gpxData <= 180000`, `photoDataUrl <= 180000`, `gearCheckedIds.size() <= 100`) to prevent Denial-of-Wallet storage abuse.
7. **Secure List Queries**: Private collections (`bookings`, `sos_alerts`) enforce `resource.data.userId == request.auth.uid` inside `allow list`. Public/shared `routes` allow listing only where `resource.data.visibility == 'public'` OR `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile**: `{ uid, displayName: "A", preferredTheme: "light", hapticsEnabled: true, isAdmin: true, createdAt, updatedAt }` -> Rejected by `hasOnly(...)`.
2. **Identity Spoofing on Route**: Creating `/routes/r1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"` -> Rejected by `data.ownerId == request.auth.uid`.
3. **PII Snooping**: Reading `/users/victim_uid/private/info` as `"attacker_uid"` -> Rejected by `request.auth.uid == userId`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` creating a `trail_report` -> Rejected by `isVerifiedUser()`.
5. **Client Timestamp Forgery**: Creating a `booking` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> Rejected.
6. **Terminal State Bypass on SOS**: Updating an `sos_alert` where `existing().status == 'resolved'` back to `'active'` -> Rejected.
7. **Terminal State Bypass on Booking**: Updating a `booking` where `existing().status == 'cancelled'` back to `'confirmed'` -> Rejected.
8. **1MB Path Poisoning**: Creating `/routes/` with 500-char ID -> Rejected by `isValidId(routeId)`.
9. **Array Overflow on Private Gear**: Writing `gearCheckedIds` with 250 items -> Rejected by `.size() <= 100`.
10. **Value Poisoning on Trail Report**: Updating `trail_reports` `confirmCount` with a string `"999"` -> Rejected by `isValidTrailReport()`.
11. **Query Scraping Private Routes**: Listing `/routes` without owner filter when private routes exist -> `allow list` rejects docs where `visibility == 'private'` and `ownerId != request.auth.uid`.
12. **Mutating Author on Trail Report Update**: Updating `trail_reports/rep1` changing `authorId` -> Rejected by `affectedKeys().hasOnly(['confirmCount'])` & immutable `authorId`.
