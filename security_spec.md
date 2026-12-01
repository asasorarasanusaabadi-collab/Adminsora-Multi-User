# Security Specification — MinSora Multi-Tenant ERP (Firestore Rules)

## 1. Data Invariants
1. **Default Deny Catch-All**: Unauthenticated requests (`request.auth == null`) are unconditionally denied across all paths.
2. **Strict Tenant Ownership (`userId`)**: Every document in `products`, `ingredients`, `productions`, `purchases`, `sales`, `expenses`, `cash_transactions`, `hppHistory`, and `audits` must have `userId == request.auth.uid` on `create`, immutable `userId` on `update`, and `resource.data.userId == request.auth.uid` on `get`, `list`, and `delete`.
3. **PII & Profile Isolation (`/users/{userId}`)**: Standard users can only read/write their own `/users/{userId}` document and `/users/{userId}/settings/{settingId}` subcollection; `allow list` on `/users`, manual lock/unlock, payment verification, and extending `expiredAt` are restricted strictly to `isSuperAdmin()` (`request.auth.token.email == 'asasorarasanusaabadi@gmail.com' && request.auth.token.email_verified == true`).
4. **No Self-Activation / Expiration Tampering**: Standard users can create a profile only with `subscriptionStatus == 'trial'`, can auto-lock (`'locked'`) or submit payment proof (`'pending_verification'`), and can NEVER set `subscriptionStatus == 'active'` or modify `registeredAt`/`expiredAt` once set.
5. **Global Token Configuration (`/system_settings/{configId}`)**: Any signed-in user may `get` `/system_settings/tokenConfig` (so locked accounts can view payment instructions and purchase links), while `list`, `create`, and `update` are restricted strictly to `isSuperAdmin()`, and `delete` is denied.
6. **No Query Trust Delegation**: `allow list` strictly evaluates `resource.data.userId == request.auth.uid || isSuperAdmin()` with zero `get()`/`exists()` calls.
7. **Path Variable Hardening & Validation Blueprints**: All document IDs match `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars), and every write validates exact allowed keys (`hasAll` + `hasOnly`), types, and bounded string/list lengths.

## 2. Dirty Dozen Payloads (Must Return `PERMISSION_DENIED`)
1. Unauthenticated read/write to `/users/{uid}`, `/system_settings/tokenConfig`, or `/products/{id}`.
2. User A reading `/users/{userB_uid}` or `/users/{userB_uid}/settings/companyProfile`.
3. User A listing `/products` without `where('userId', '==', userA.uid)`.
4. User A creating a `Product` with `userId: userB.uid` (`Identity Spoofing`).
5. User A creating a `Product` with an extra shadow field `isAdmin: true` (`Shadow Field`).
6. User A updating `userId` on an existing `Sale` (`Immortal Field` violation).
7. User A injecting a 2KB document ID into `/products/{productId}` (`Resource Poisoning`).
8. User A writing a `Product` with `name` exceeding 200 characters (`Value Poisoning`).
9. User A writing a `Sale` with `qty` as a string instead of a number (`Type Safety` violation).
10. User A creating an `Ingredient` with invalid status `'Bypassed'`.
11. User A (or an unverified `email_verified: false` account) listing `/users` collection or modifying `/system_settings/tokenConfig`.
12. User A deleting or modifying User B's `ProductionBatch`, `AuditRecord`, or `/users/{userB_uid}`.
13. Standard user setting `subscriptionStatus: 'active'` or extending their own `expiredAt` / `verifiedAt` on `/users/{userA_uid}` (`Privilege Escalation`).
14. Super Admin attempting to overwrite tenant ERP data (`/products/{id}`) or deleting `/system_settings/tokenConfig`.
