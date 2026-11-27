// server/domain/organizationRoles.js

const ORGANIZATION_ROLES = Object.freeze({
  OWNER: "OWNER",
  EDITOR: "EDITOR",
  WRITER: "WRITER"
});

const ALL_ORGANIZATION_ROLES = Object.freeze(Object.values(ORGANIZATION_ROLES));

const isValidOrgRole = (role) => ALL_ORGANIZATION_ROLES.includes(role);

// Role hierarchy levels for authorization checks
const ROLE_HIERARCHY = Object.freeze({
  [ORGANIZATION_ROLES.OWNER]: 3,
  [ORGANIZATION_ROLES.EDITOR]: 2,
  [ORGANIZATION_ROLES.WRITER]: 1
});

const hasMinOrgRole = (currentRole, minRole) => {
  const currentLevel = ROLE_HIERARCHY[currentRole] || 0;
  const requiredLevel = ROLE_HIERARCHY[minRole] || 0;
  return currentLevel >= requiredLevel;
};

module.exports = {
  ORGANIZATION_ROLES,
  ALL_ORGANIZATION_ROLES,
  ROLE_HIERARCHY,
  isValidOrgRole,
  hasMinOrgRole
};
