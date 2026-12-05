import { API_ROLE_TO_PRISMA } from '@lon-crm/shared';

/** Map form/API values to assignable staff roles (OWNER and STAFF only). */
export function normalizeStaffTargetRole(input) {
  const key = String(input ?? 'staff').trim().toLowerCase();
  if (key === 'employee' || key === 'team' || key === 'staff') return 'staff';
  return key;
}

/**
 * Owner / Manager → STAFF only.
 */
export function assertCanAssignStaffRole(actorRole, targetRoleInput) {
  const target = normalizeStaffTargetRole(targetRoleInput);
  const actor = String(actorRole ?? '').toLowerCase();

  if (actor === 'owner' || actor === 'manager') {
    if (target === 'staff') {
      return 'STAFF';
    }
    const err = new Error('Only Staff role can be assigned');
    err.status = 400;
    err.code = 'INVALID_STAFF_ROLE';
    throw err;
  }

  const err = new Error('Only owner can add staff');
  err.status = 403;
  throw err;
}