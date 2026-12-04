export const API_PREFIX: '/api/v1';

export const LOCAL_API_BASE: 'http://localhost:8080';
export const LOCAL_WEB_ORIGIN: 'http://localhost:5173';

export function trimTrailingSlash(value: unknown): string;
export function resolveWebOrigins(env?: Record<string, string | undefined>): string[];
export const WHATSAPP_WEBHOOK_PATH: '/api/v1/public/whatsapp/webhook';
export const LONSA_PUBLIC_ORIGIN: 'https://www.lonsa.in';
export const WHATSAPP_WEBHOOK_CALLBACK_URL: 'https://www.lonsa.in/api/v1/public/whatsapp/webhook';
export function resolvePublicWebhookCallbackUrl(env?: Record<string, string | undefined>): string;

export function resolveApiBase(options: {
  apiUrlFromEnv?: string;
  isDev: boolean;
  browserOrigin?: string;
}): string;
export function deploymentLabel(env?: Record<string, string | undefined>): 'local' | 'production' | 'vercel';

export type OrgRole =
  | 'owner'
  | 'manager'
  | 'team'
  | 'receptionist'
  | 'accountant'
  | 'viewer';

export type Permission =
  | 'dashboard:read'
  | 'calendar:read'
  | 'calendar:write'
  | 'customers:read'
  | 'customers:write'
  | 'pos:read'
  | 'pos:write'
  | 'staff:read'
  | 'staff:write'
  | 'inventory:read'
  | 'inventory:write'
  | 'marketing:read'
  | 'marketing:write'
  | 'ai:read'
  | 'ai:write'
  | 'settings:read'
  | 'settings:write'
  | 'org:admin'
  | 'platform_request:read'
  | 'platform_request:write';

export const ROLE_HOME_ROUTES: Record<OrgRole, string>;

export type StaffAccessKey =
  | 'dashboard'
  | 'calendar'
  | 'pos'
  | 'customers'
  | 'staff'
  | 'inventory'
  | 'inbox'
  | 'marketing'
  | 'ai';

export type StaffAccessConfig = Record<StaffAccessKey, boolean> & {
  appointmentNotificationsOnly?: boolean;
};

export const DEFAULT_STAFF_ACCESS: StaffAccessConfig;
export const STAFF_ACCESS_MODULES: readonly {
  key: StaffAccessKey;
  label: string;
  path?: string;
  description: string;
}[];

export function normalizeStaffAccess(raw?: unknown): StaffAccessConfig;
export function homeRouteForRole(role: string, staffAccess?: StaffAccessConfig | null): string;
export function hasPermission(
  role: string,
  permission: string,
  staffAccess?: StaffAccessConfig | null,
): boolean;
export function canAccessPath(
  role: string,
  pathname: string,
  staffAccess?: StaffAccessConfig | null,
  routePermissions?: Record<string, string> | null,
): boolean;