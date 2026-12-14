/**
 * Dynamic Capability Constants
 *
 * Centralized capability names matching backend `utils/types.py` `ManagementType`.
 * Used for scalable, user-based (and role-based) feature access via `DynamicUser` /
 * `DynamicRole` instead of hardcoding static roles on individual features.
 */
export const CAPABILITIES = {
  PUSH_NOTIFICATIONS: "Push Notifications",
} as const;

export type Capability = (typeof CAPABILITIES)[keyof typeof CAPABILITIES];
