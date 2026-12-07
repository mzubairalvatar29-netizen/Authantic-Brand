# Security Specification & Payload-First Verification

## 1. Data Invariants
1. No unauthenticated user or standard member may read or write any Firestore collection (`portal_settings`, `tools`, `guides`, `support_settings`, `admin_users`) directly via client SDK; member data is served exclusively through authenticated server endpoints (`/api/member/*`).
2. Only verified Google accounts whose email is either the bootstrapped owner email (`mzubairalvatar29@gmail.com`) or an active document in `admin_users/{email}` with `isActive == true` may read or mutate admin Firestore collections.
3. Plaintext member access codes and access-code hashes are never stored in browser `localStorage`, `sessionStorage`, or client-readable Firestore fields.
4. Every Firestore write enforces strict field allowlists (`hasAll` + `hasOnly`), string length bounds, type validation, immutable `createdAt`/`addedBy` fields on update, and server timestamp equality (`request.time`).
5. Every `admin_users` document requires `email == adminEmail` and blocks self-escalation by non-admins.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read on `portal_settings/main`**: `{ auth: null, op: "get", path: "portal_settings/main" }`
2. **Non-admin verified user listing `tools`**: `{ auth: { uid: "u2", email: "buyer@example.com", email_verified: true }, op: "list", path: "tools" }`
3. **Unverified email spoofing bootstrapped admin**: `{ auth: { uid: "u3", email: "mzubairalvatar29@gmail.com", email_verified: false }, op: "get", path: "portal_settings/main" }`
4. **Non-admin self-registering in `admin_users`**: `{ auth: { uid: "u4", email: "attacker@example.com", email_verified: true }, op: "create", path: "admin_users/attacker@example.com", data: { email: "attacker@example.com", role: "super_admin", isActive: true } }`
5. **Non-admin reading another admin's PII doc**: `{ auth: { uid: "u5", email: "other@example.com", email_verified: true }, op: "get", path: "admin_users/mzubairalvatar29@gmail.com" }`
6. **Admin shadow-field injection on `tools/tool-1`**: `{ auth: "admin", op: "create", path: "tools/tool-1", data: { ...validTool, isAdminBypass: true } }`
7. **Oversized string DoS on `tools/tool-1`**: `{ auth: "admin", op: "create", path: "tools/tool-1", data: { ...validTool, description: "a".repeat(5000) } }`
8. **Invalid path ID poisoning on `tools`**: `{ auth: "admin", op: "create", path: "tools/" + "x".repeat(200), data: validTool }`
9. **Spoofed `updatedBy` UID on `guides/step-1`**: `{ auth: "admin", op: "create", path: "guides/step-1", data: { ...validGuide, updatedBy: "different-uid" } }`
10. **Client-forged timestamp on `support_settings/main`**: `{ auth: "admin", op: "create", path: "support_settings/main", data: { ...validSupport, updatedAt: new Date(0) } }`
11. **Invalid `iconKey` enum on `tools/tool-1`**: `{ auth: "admin", op: "create", path: "tools/tool-1", data: { ...validTool, iconKey: "malicious_svg" } }`
12. **Mutating immutable `createdAt` on `admin_users`**: `{ auth: "admin", op: "update", path: "admin_users/staff@example.com", data: { createdAt: "serverTimestamp" } }`
