/** Request form values → Postgres org_role enum (OWNER or STAFF). */
const FORM_TO_DB = {
  owner: 'OWNER',
  staff: 'STAFF',
  employee: 'STAFF',
  team: 'STAFF',
};

export function normalizeRequestedRole(input) {
  if (!input) return 'OWNER';
  const key = String(input).trim().toLowerCase();
  if (FORM_TO_DB[key]) return FORM_TO_DB[key];
  const upper = String(input).trim().toUpperCase();
  if (upper === 'OWNER' || upper === 'STAFF') return upper;
  return 'STAFF';
}

export const REQUEST_ACCESS_ROLE_OPTIONS = [
  { value: 'owner', label: 'Owner (full access, new business)' },
  { value: 'staff', label: 'Staff' },
];

export function formatRequestedRoleForDisplay(dbRole) {
  if (!dbRole) return 'Owner';
  return String(dbRole).toUpperCase() === 'OWNER' ? 'Owner' : 'Staff';
}