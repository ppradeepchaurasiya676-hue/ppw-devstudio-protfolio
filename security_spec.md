# Security Specification: PPW DevStudio Admin & Portfolio Firestore Rules

## 1. Data Invariants
1. **Verified Admin Gate**: Only `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.token.email == 'ppradeepchaurasiya676@gmail.com'` satisfy `isAdmin()`.
2. **Public Catalog (`/projects`, `/services`)**: Anyone may `get` and `list` documents (no PII stored). Only `isAdmin()` may `create`, `update`, or `delete`. All mutations must pass strict schema, size, key allowlist, array bound (`<= 12`), and server-timestamp (`request.time`) checks. `authorId` and `createdAt` are immutable after creation.
3. **Contact Inbox (`/messages`)**: Anyone (including unauthenticated visitors) may `create` a message strictly with `status == 'new'`, `createdAt == request.time`, valid email pattern, bounded string lengths, and no shadow fields. `get`, `list`, `update`, and `delete` are strictly restricted to `isAdmin()` to protect sender PII (`name`, `email`, `message`). On `update`, only `status` and `updatedAt` may change (`updatedAt == request.time`).
4. **Path ID Hardening**: Every single-document target rule (`get`, `create`, `update`, `delete`) enforces `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, length `<= 128`). `list` operations do not evaluate `isValidId`.
5. **Default Deny**: Root catch-all denies all reads and writes on any undefined path (including `/test/connection`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. Unauthenticated write to `/projects/p1` (`create`).
2. Non-admin verified Google account (`attacker@gmail.com`) write to `/projects/p1` (`create`).
3. Spoofed unverified admin token (`email == 'ppradeepchaurasiya676@gmail.com'`, `email_verified == false`) reading `/messages` (`list`).
4. Shadow field injection on `/projects/p1` create (extra key `isVerified: true`).
5. Shadow field injection on `/messages/m1` create (extra key `isAdmin: true`).
6. Status shortcut on `/messages/m1` create (`status: 'replied'` instead of `'new'`).
7. Invalid email format on `/messages/m1` create (`email: 'not-an-email'`).
8. Unauthenticated or non-admin `get` / `list` on `/messages` (PII leak attempt).
9. Oversized message body (`> 3000` chars) on `/messages/m1` create (Denial of Wallet).
10. ID poisoning (`1500` char ID or invalid chars `../../admin`) on `/projects/{id}` create.
11. Client-forged timestamp (`createdAt != request.time`) on `/services/s1` create.
12. Value poisoning on `/projects/p1` update (changing `technologies` to a list with `> 12` elements or mutating immutable `authorId`/`createdAt`).
