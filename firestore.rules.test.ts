/**
 * Security Rule Verification Checklist for The Cheesecake Studio
 * Maps each "Dirty Dozen" payload from security_spec.md to the exact rule gate.
 */
export const SECURITY_TEST_CASES = [
  { id: 1, name: 'Unauthenticated Order Creation', target: '/orders/o1', expected: 'PERMISSION_DENIED', gate: 'isVerified()' },
  { id: 2, name: 'Identity Spoofing on Order', target: '/orders/o2', expected: 'PERMISSION_DENIED', gate: 'data.userId == request.auth.uid' },
  { id: 3, name: 'Admin Email Spoof (unverified)', target: '/menuItems/m1', expected: 'PERMISSION_DENIED', gate: 'request.auth.token.email_verified == true' },
  { id: 4, name: 'Shadow Field Injection (Menu)', target: '/menuItems/m2', expected: 'PERMISSION_DENIED', gate: 'data.keys().hasOnly(allowedKeys)' },
  { id: 5, name: 'Shadow Field Injection (Order)', target: '/orders/o3', expected: 'PERMISSION_DENIED', gate: 'data.keys().hasOnly(allowedKeys)' },
  { id: 6, name: 'Status Skipping on Create', target: '/orders/o4', expected: 'PERMISSION_DENIED', gate: "incoming().status == 'pending'" },
  { id: 7, name: 'Unauthorized Order Read (PII Leak)', target: '/orders/other', expected: 'PERMISSION_DENIED', gate: 'existing().userId == request.auth.uid || isAdmin()' },
  { id: 8, name: 'Unscoped List Scrape', target: '/orders', expected: 'PERMISSION_DENIED', gate: 'resource.data.userId == request.auth.uid || isAdmin()' },
  { id: 9, name: 'Customer Modifying Order Total', target: '/orders/o5', expected: 'PERMISSION_DENIED', gate: "affectedKeys().hasOnly(['status', 'updatedAt'])" },
  { id: 10, name: 'Customer Reopening Completed Order', target: '/orders/o6', expected: 'PERMISSION_DENIED', gate: "existing().status == 'pending'" },
  { id: 11, name: 'Resource Poisoning / Oversized ID', target: '/menuItems/<150-chars>', expected: 'PERMISSION_DENIED', gate: 'isValidId(itemId)' },
  { id: 12, name: 'Client Timestamp Tampering', target: '/orders/o7', expected: 'PERMISSION_DENIED', gate: 'incoming().createdAt == request.time' },
] as const;
