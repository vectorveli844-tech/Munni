// Phase 0 Security Rules Verification Reference (Dirty Dozen Test Matrix)
// Designed for @firebase/rules-unit-testing verification against firestore.rules

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Shadow Field Injection on Profile', collection: 'users', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Identity Spoofing on Route', collection: 'routes', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'PII Snooping on User Private Subcollection', collection: 'users/victim/private/info', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unverified Email Write on Trail Report', collection: 'trail_reports', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Client Timestamp Forgery on Booking', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Terminal State Bypass on SOS Alert', collection: 'sos_alerts', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Terminal State Bypass on Booking', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Long ID Poisoning on Route', collection: 'routes', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Unbounded Gear Array Overflow', collection: 'users/me/private/info', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Type Poisoning on Confirm Count', collection: 'trail_reports', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Listing Private Routes of Other Users', collection: 'routes', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Author Mutation on Trail Report', collection: 'trail_reports', expected: 'PERMISSION_DENIED' },
] as const;
