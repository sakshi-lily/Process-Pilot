export const ROLES = ["OWNER", "ADMIN", "MEMBER", "VIEWER"] as const;
export type Role = (typeof ROLES)[number];

/** The one permission table. The API enforces it; the interface reads it to hide what you cannot do. */
const MINIMUM_ROLE = {
  "organization.read": "VIEWER",
  "organization.update": "ADMIN",
  "organization.delete": "OWNER",
  "workflow.read": "VIEWER",
  "workflow.write": "MEMBER",
  "workflow.delete": "ADMIN",
  "integration.manage": "ADMIN",
  "team.manage": "ADMIN",
  "subscription.manage": "OWNER",
} as const satisfies Record<string, Role>;

export type Permission = keyof typeof MINIMUM_ROLE;

/** ROLES runs from most to least powerful, so a lower index outranks a higher one. */
export const can = (role: Role, permission: Permission) => ROLES.indexOf(role) <= ROLES.indexOf(MINIMUM_ROLE[permission]);
