// File: org.ts
// Path: src/types/org.ts
//
// Users, roles, permissions, masters, lookups, notifications, help.

import type { NamedRef, Person } from './api';
import type { PermissionKey, PermissionScope } from '@/config/permissions';

export type Grant = PermissionScope | true;
export type PermissionMap = Partial<Record<PermissionKey, Grant>>;

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string | null;
  employeeId: string | null;
  isSuperAdmin: boolean;
  /** CASPA tbl_userdetails.user_type — per-type page defaults only (35 = developer) */
  caspaUserType?: number | null;
  roleId: string;
  role: NamedRef;
  department: NamedRef | null;
  designation: NamedRef | null;
  /** the company this user belongs to */
  tenant: TenantRef;
  /** pick the user's standard client columns (CSR, B2B…) */
  businessUnits: { businessUnit: { id: string; name: string; code: string | null } }[];
  serviceLines: { serviceLine: { id: string; name: string; code: string | null } }[];
  permissions: PermissionMap;
}

export type TenantStatus = 'ACTIVE' | 'SUSPENDED';
export type TenantPlan = 'TRIAL' | 'STANDARD' | 'ENTERPRISE';

export interface TenantRef {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  plan: TenantPlan;
}

export interface UserPerson extends Person {
  employeeId: string | null;
}

export interface UserListItem {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string | null;
  email: string;
  employeeId: string | null;
  phone: string | null;
  workingLocation: string | null;
  isActive: boolean;
  isSuperAdmin: boolean;
  dateOfJoin: string | null;
  createdAt: string;
  role: NamedRef;
  department: NamedRef | null;
  designation: NamedRef | null;
  reportingTo: UserPerson | null;
  teamLead: UserPerson | null;
  _count: { subordinates: number; teamMembers: number; spocsHandled: number };
}

export interface UserDetail extends UserListItem {
  middleName: string | null;
  timezone: string | null;
  dateOfBirth: string | null;
  updatedAt: string;
  createdBy: UserPerson | null;
  businessUnits: { businessUnit: NamedRef }[];
  serviceLines: { serviceLine: NamedRef }[];
  subordinates: UserPerson[];
  teamMembers: UserPerson[];
}

export interface UserInput {
  email?: string;
  firstName: string;
  lastName: string;
  middleName?: string | null;
  displayName?: string | null;
  employeeId?: string | null;
  phone?: string | null;
  workingLocation?: string | null;
  timezone?: string | null;
  dateOfBirth?: string | null;
  dateOfJoin?: string | null;
  roleId: string;
  departmentId?: string | null;
  designationId?: string | null;
  reportingToId?: string | null;
  teamLeadId?: string | null;
  businessUnitIds?: string[];
  serviceLineIds?: string[];
  isSuperAdmin?: boolean;
}

export interface UserOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeId: string | null;
  designation: NamedRef | null;
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  createdAt: string;
  _count?: { users: number; permissions: number };
}

export interface RoleDetail extends Role {
  permissions: RoleGrant[];
  users: { id: string; firstName: string; lastName: string; email: string }[];
}

export interface RoleGrant {
  permissionKey: string;
  scope: PermissionScope;
}

export interface ScopeOption {
  value: PermissionScope;
  label: string;
  desc: string;
}

export interface MasterRow {
  id: string;
  name: string;
  code: string | null;
  isActive: boolean;
  createdAt: string;
  _count: { users: number; clientSpocs?: number };
}

export type LookupType =
  | 'INDUSTRY'
  | 'CLIENT_CATEGORY'
  | 'EMPLOYEE_SIZE'
  | 'LOCATION_TYPE'
  | 'TECH_CATEGORY'
  | 'DOCUMENT_TYPE'
  | 'SPOC_SOURCE'
  | 'EMAIL_SOURCE'
  | 'SALES_STATUS'
  | 'PROGRAM_SECTOR'
  | 'PROJECT'
  | 'SPOC_ROLE'
  | 'DECISION_AUTHORITY'
  | 'ORG_TYPE'
  | 'REVENUE_BAND'
  // client add-ons (23 Nov 2026)
  | 'CSR_ROLE'
  | 'GOVT_ORG_TYPE'
  | 'INSTITUTE_TYPE';

export interface Lookup {
  id: string;
  type: LookupType;
  code: string;
  label: string;
  order: number | null;
  isActive: boolean;
  isSystem: boolean;
  meta: Record<string, unknown> | null;
}

export type NotificationType =
  | 'SPOC_ASSIGNED'
  | 'NOTE_ADDED'
  | 'STEP_RUN_FINISHED'
  | 'STEP_RUN_FAILED'
  | 'SPOC_APPROVAL_NEEDED'
  | 'SYSTEM_ALERT'
  | 'CLIENT_ASSIGNED'
  | 'TICKET_UPDATE'
  | 'HANDOVER_NEEDED'
  | 'HANDOVER_DONE'
  | 'NOTICE'
  | 'REMINDER';

export type NotificationSeverity = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';

export interface AppNotification {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  body: string | null;
  /** in-app path to open, e.g. /clients/<id>?tab=pipeline */
  link: string | null;
  referenceId: string;
  referenceType: 'CLIENT' | 'SPOC' | 'STEP_RUN' | 'SYSTEM_ALERT' | 'TICKET' | 'USER';
  isRead: boolean;
  readAt: string | null;
  /** must-read: a pop-up at login until "Got it"; never cleared by "mark all read" */
  priority?: boolean;
  /** a notice's sender (must-read endpoint only) */
  from?: string | null;
  createdAt: string;
}

/** what the login pop-up shows */
export interface MustRead {
  priority: AppNotification[];
  latest: AppNotification[];
  /** unread notifications that are not must-read */
  unread: number;
}

export interface NoticeInput {
  title: string;
  body?: string;
  /** an app page (/clients/…) or a web address (https://…) */
  link?: string;
  priority: boolean;
  to:
    | { kind: 'people'; userIds: string[] }
    | { kind: 'team' }
    | { kind: 'role'; roleIds: string[] }
    | { kind: 'everyone' };
}

export type AuthLogType =
  | 'LOGIN'
  | 'LOGOUT'
  | 'REFRESH'
  | 'PASSWORD_RESET'
  | 'PASSWORD_CHANGE'
  | 'ACCOUNT_CREATED'
  | 'ACCOUNT_DEACTIVATED'
  | 'ACCOUNT_REACTIVATED'
  | 'FAILED_LOGIN';

export interface AuthLog {
  id: string;
  type: AuthLogType;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  user: { id: string; firstName: string; lastName: string; email: string };
}

export interface SavedView<C = Record<string, unknown>> {
  id: string;
  module: string;
  name: string;
  config: C;
  isDefault: boolean;
  isShared: boolean;
  isOwner: boolean;
  user: Person;
  createdAt: string;
  updatedAt: string;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  category: string;
  module: string | null;
  order: number;
  isPublished: boolean;
  helpfulCount: number;
  notHelpfulCount: number;
  updatedAt: string;
}

export interface SearchResults {
  clients: {
    id: string;
    name: string;
    shortName: string | null;
    status: string;
    city: string | null;
  }[];
  spocs: {
    id: string;
    firstName: string;
    lastName: string | null;
    designation: string | null;
    email: string | null;
    client: NamedRef;
  }[];
  users: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    designation: { name: string } | null;
  }[];
}

// ── system alerts ────────────────────────────────────────────────────────────

export interface SystemAlert {
  id: string;
  key: string;
  severity: NotificationSeverity;
  source: 'pipeline' | 'engine' | 'api';
  title: string;
  body: string | null;
  link: string | null;
  meta: Record<string, unknown> | null;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedAt: string | null;
  resolvedBy: { id: string; firstName: string; lastName: string | null } | null;
}
