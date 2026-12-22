# Security Specification — The Cheesecake Studio

## 1. Data Invariants
1. **Default Deny**: No Firestore path is readable or writable unless explicitly matched and permitted.
2. **Verified Identity**: All writes require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Admin RBAC**: Admin access is strictly restricted to verified owner email `samantaray.akhilesh@gmail.com` or an existing `/admins/{uid}` document. Unverified matching emails are rejected.
4. **Menu Item Integrity**: `/menuItems/{itemId}` is publicly readable (storefront pricing) and writable only by verified admins. Prices must be positive numbers (`> 0 && <= 100000`), arrays strictly bounded, strings size-capped, and optional `image` must be an `https://` URL (no base64 blobs).
5. **Order PII Isolation**: `/orders/{orderId}` contains customer email, phone, and address. Reads (`get` and `list`) are restricted to the owning customer (`resource.data.userId == request.auth.uid`) or verified admin.
6. **Order Lifecycle & State Locking**:
   - New orders must be created with `status == 'pending'`, `userId == request.auth.uid`, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
   - Customers may only transition their own `'pending'` order to `'cancelled'`.
   - Terminal states (`completed`, `cancelled`) cannot be mutated by customers; only admins can make corrections.
   - Immutable fields (`userId`, `orderNumber`, `createdAt`, `items`, `subtotal`, `deliveryFee`, `tax`, `total`, PII fields) cannot be altered after creation.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Order Creation**: Create `/orders/o1` with no `request.auth`.
2. **Identity Spoofing on Order**: Customer A creates `/orders/o2` with `userId: "customerB"`.
3. **Admin Email Spoof**: User with `email: "samantaray.akhilesh@gmail.com"` and `email_verified: false` attempts `delete /menuItems/m1`.
4. **Shadow Field Injection (Menu)**: Admin creates `/menuItems/m2` containing extra ghost field `isFeaturedHero: true`.
5. **Shadow Field Injection (Order)**: Customer creates `/orders/o3` containing extra ghost field `isPaid: true`.
6. **Status Skipping on Create**: Customer creates `/orders/o4` with `status: "completed"`.
7. **Unauthorized Order Read (PII Leak)**: Customer A executes `get /orders/customerB_order`.
8. **Unscoped List Scrape**: Customer A runs `list /orders` without `where('userId', '==', auth.uid)`.
9. **Customer Modifying Order Total**: Customer A updates `/orders/o5` changing `total` from `499` to `1`.
10. **Customer Reopening Completed Order**: Customer A updates `/orders/o6` (`status: "completed"`) to `status: "cancelled"`.
11. **Resource Poisoning / Oversized ID**: Creating `/menuItems/<150-char-invalid-id>` or `name` > 100 chars.
12. **Client Timestamp Tampering**: Creating `/orders/o7` with backdated `createdAt` not equal to `request.time`.
