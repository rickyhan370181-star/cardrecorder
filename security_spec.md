# ExpoFolio Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every document in `exhibitions`, `cards`, and `cards/{cardId}/notes` belongs strictly to `ownerId == request.auth.uid`. No other user may `get`, `list`, `create`, `update`, or `delete` any document.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Relational Referential Integrity (Master Gate)**:
   - Creating a `BusinessCard` requires `exhibitionId` to reference an existing `/exhibitions/{exhibitionId}` document owned by `request.auth.uid`.
   - Any read/write on `/cards/{cardId}/notes/{noteId}` requires the parent `/cards/{cardId}` document to exist and belong to `request.auth.uid`.
4. **Immutable Fields**: `ownerId`, `createdAt`, and (on notes) `cardId` can never be mutated after creation.
5. **Temporal Integrity**: `createdAt == request.time` on creation; `updatedAt == request.time` on creation and update.
6. **Terminal State Lock**: Once a card's `followUpStatus` is set to `'archived'`, no subsequent updates are permitted.
7. **Strict Schema & Bounds**: Exact key allowlists on create (`hasAll` + `hasOnly`), action-based `affectedKeys().hasOnly(...)` on update, `.size()` bounds on every string and array, and `isValidId()` on all document path variables for single-doc operations.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated List**: `list /cards` with `auth == null`.
2. **Unverified Email Write**: `create /exhibitions/ex1` where `auth.token.email_verified == false`.
3. **Cross-Tenant PII Read**: User B executes `get /cards/cardA` owned by User A.
4. **Unscoped List Scraping**: User B executes `list /cards` without matching `ownerId == auth.uid`.
5. **Identity Spoofing**: User A creates `/exhibitions/ex1` with `ownerId: "userB"`.
6. **Orphaned Card Write**: User A creates `/cards/c1` referencing non-existent `exhibitionId: "ghost_expo"`.
7. **Cross-Tenant Parent Injection**: User A creates `/cards/c1` referencing User B's `exhibitionId`.
8. **Shadow Field Injection**: User A creates or updates `/cards/c1` including an extra `"isAdmin": true` ghost field.
9. **ID Poisoning**: User A creates `/cards/` with a 200-character or special-character document ID (`"../../etc/passwd"`).
10. **Value / Resource Poisoning**: User A updates `conversationSummary` with a 10,000-character string or `tags` with 15 elements.
11. **Timestamp Forgery**: User A creates `/exhibitions/ex1` with a client-fabricated `createdAt` instead of `request.time`.
12. **Terminal State Mutation**: User A attempts to update a card whose existing `followUpStatus == 'archived'`.
