import { z } from 'zod';

export const OrgRoleSchema = z.enum([
  'owner',
  'staff',
  'manager',
  'team',
  'receptionist',
  'accountant',
  'viewer',
]);

export const PermissionSchema = z.enum([
  'dashboard:read',
  'calendar:read',
  'calendar:write',
  'customers:read',
  'customers:write',
  'pos:read',
  'pos:write',
  'staff:read',
  'staff:write',
  'inventory:read',
  'inventory:write',
  'marketing:read',
  'marketing:write',
  'ai:read',
  'ai:write',
  'settings:read',
  'settings:write',
  'org:admin',
  'platform_request:read',
  'platform_request:write',
]);

const ALL_PERMISSIONS = PermissionSchema.options;

export const ROLE_PERMISSIONS = {
  owner: ALL_PERMISSIONS,
  manager: [
    'dashboard:read',
    'calendar:read',
    'calendar:write',
    'customers:read',
    'customers:write',
    'pos:read',
    'pos:write',
    'staff:read',
    'staff:write',
    'inventory:read',
    'inventory:write',
    'marketing:read',
    'marketing:write',
    'ai:read',
    'ai:write',
    'settings:read',
    'settings:write',
    'platform_request:read',
    'platform_request:write',
  ],
  team: [
    'dashboard:read',
    'calendar:read',
    'calendar:write',
    'customers:read',
    'customers:write',
    'pos:read',
    'pos:write',
    'inventory:read',
    'ai:read',
    'staff:read',
  ],
  receptionist: [
    'dashboard:read',
    'calendar:read',
    'calendar:write',
    'customers:read',
    'customers:write',
    'pos:read',
  ],
  accountant: ['dashboard:read', 'pos:read', 'inventory:read', 'customers:read'],
  viewer: ['dashboard:read', 'calendar:read', 'customers:read', 'pos:read'],
};

/** Pages & alert scopes configurable by salon Owner / Manager via Settings toggles for Staff (team). */
export const DEFAULT_STAFF_ACCESS = {
  dashboard: true,
  calendar: true,
  pos: true,
  customers: true,
  staff: true,
  inventory: true,
  inbox: false,
  marketing: false,
  ai: true,
  appointmentNotificationsOnly: false,
};

export const STAFF_ACCESS_MODULES = [
  { key: 'calendar', path: '/calendar', label: 'Calendar', description: 'View daily schedule, check in, and complete appointments.' },
  { key: 'dashboard', path: '/dashboard', label: 'Dashboard', description: 'Revenue pulse, daily overview, and branch performance.' },
  { key: 'pos', path: '/pos', label: 'POS & Billing', description: 'Create bills, apply discounts, and record checkout payments.' },
  { key: 'customers', path: '/customers', label: 'Customers', description: 'View customer profiles, phone numbers, and visit history.' },
  { key: 'staff', path: '/staff', label: 'Staff & Payroll', description: 'View staff roster, attendance, and payroll summaries.' },
  { key: 'inventory', path: '/inventory', label: 'Inventory', description: 'View product stock levels and low-stock items.' },
  { key: 'inbox', path: '/inbox', label: 'WhatsApp Inbox', description: 'Read and reply to guest WhatsApp messages.' },
  { key: 'marketing', path: '/marketing', label: 'Marketing', description: 'View and send salon WhatsApp campaigns.' },
  { key: 'ai', path: '/ai', label: 'AI Studio', description: 'Use AI Studio marketing copy and salon insights.' },
];

const STAFF_HOME_ORDER = [
  ['calendar', '/calendar'],
  ['pos', '/pos'],
  ['dashboard', '/dashboard'],
  ['customers', '/customers'],
  ['staff', '/staff'],
  ['inventory', '/inventory'],
  ['inbox', '/inbox'],
  ['marketing', '/marketing'],
  ['ai', '/ai'],
];

const PATH_TO_STAFF_KEY = {
  '/dashboard': 'dashboard',
  '/calendar': 'calendar',
  '/pos': 'pos',
  '/customers': 'customers',
  '/staff': 'staff',
  '/inventory': 'inventory',
  '/inbox': 'inbox',
  '/marketing': 'marketing',
  '/ai': 'ai',
};

export function normalizeStaffAccess(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const next = { ...DEFAULT_STAFF_ACCESS };
  for (const key of Object.keys(DEFAULT_STAFF_ACCESS)) {
    if (typeof src[key] === 'boolean') {
      next[key] = src[key];
    }
  }
  return next;
}

function teamPermissionsForAccess(access) {
  const perms = new Set();
  if (access.dashboard) perms.add('dashboard:read');
  if (access.calendar) {
    perms.add('calendar:read');
    perms.add('calendar:write');
  }
  if (access.pos) {
    perms.add('pos:read');
    perms.add('pos:write');
  }
  if (access.customers) {
    perms.add('customers:read');
    perms.add('customers:write');
  }
  if (access.staff) perms.add('staff:read');
  if (access.inventory) perms.add('inventory:read');
  if (access.inbox || access.marketing) {
    perms.add('marketing:read');
    perms.add('marketing:write');
  }
  if (access.ai) perms.add('ai:read');
  return perms;
}

export function hasPermission(role, permission, staffAccess = null) {
  if ((role === 'team' || role === 'staff') && staffAccess) {
    const access = normalizeStaffAccess(staffAccess);
    return teamPermissionsForAccess(access).has(permission);
  }
  const resolvedRole = role === 'staff' ? 'team' : role;
  const perms = ROLE_PERMISSIONS[resolvedRole];
  if (!perms) return false;
  return perms.includes(permission);
}

export function canAccessPath(role, pathname, staffAccess = null, routePermissions = null) {
  const cleanPath = String(pathname ?? '').split('?')[0];
  if (cleanPath === '/settings' || cleanPath.startsWith('/smart-link')) {
    return role === 'owner' || role === 'manager';
  }
  if ((role === 'team' || role === 'staff') && staffAccess) {
    const access = normalizeStaffAccess(staffAccess);
    const key = PATH_TO_STAFF_KEY[cleanPath];
    if (key) return Boolean(access[key]);
  }
  const needed = routePermissions?.[cleanPath];
  return !needed || hasPermission(role, needed, staffAccess);
}

/** First screen after sign-in (tenant CRM, not platform admin). */
export const ROLE_HOME_ROUTES = {
  owner: '/dashboard',
  manager: '/dashboard',
  staff: '/calendar',
  team: '/calendar',
  receptionist: '/pos',
  accountant: '/dashboard',
  viewer: '/dashboard',
};

export function homeRouteForRole(role, staffAccess = null) {
  if ((role === 'team' || role === 'staff') && staffAccess) {
    const access = normalizeStaffAccess(staffAccess);
    const match = STAFF_HOME_ORDER.find(([key]) => access[key]);
    if (match) return match[1];
  }
  return ROLE_HOME_ROUTES[role] ?? '/dashboard';
}

export const PRISMA_ROLE_TO_API = {
  OWNER: 'owner',
  STAFF: 'staff',
  MANAGER: 'manager',
  TEAM: 'staff',
  RECEPTIONIST: 'staff',
  ACCOUNTANT: 'staff',
  VIEWER: 'staff',
};

export const API_ROLE_TO_PRISMA = {
  owner: 'OWNER',
  staff: 'STAFF',
  manager: 'MANAGER',
  team: 'TEAM',
  receptionist: 'RECEPTIONIST',
  accountant: 'ACCOUNTANT',
  viewer: 'VIEWER',
};