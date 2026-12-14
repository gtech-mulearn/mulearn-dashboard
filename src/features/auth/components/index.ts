/**
 * Auth Components Index
 *
 * 📍 src/features/auth/components/index.ts
 *
 * Public exports for auth components.
 */

export { ForgotPasswordForm } from "./forgot-password-form";
export { LoginForm } from "./login-form";
export { OTPLoginForm } from "./otp-login-form";
export { RegisterForm } from "./register-form";
// The details step loads on demand; `export type` is erased, so it adds nothing to the first load.
export type {
  CompanyDetailsValues,
  LearnerOrgType,
} from "./register-role-details";
export { RegisterRoleDetails } from "./register-role-details.lazy";
export { RegisterRoleSelection, type Role } from "./register-role-selection";
export { ResetPasswordForm } from "./reset-password-form";
