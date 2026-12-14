/**
 * Auth Schemas Index
 *
 * 📍 src/features/auth/schemas/index.ts
 *
 * Public exports for auth schemas and types.
 */

// The user info lives in the shared auth layer (issue 0011); re-exported here.
export {
  type PreferredMentorTier,
  PreferredMentorTierSchema,
  type UserInfo,
  type UserInfoResponse,
  UserInfoResponseSchema,
  UserInfoSchema,
} from "@/lib/auth/user-info";
// Auth schemas and types
export {
  // Schemas
  ApiResponseSchema,
  type CompanyOnboardingStatus,
  CompanyOnboardingStatusResponseSchema,
  type ForgotPasswordRequest,
  ForgotPasswordRequestSchema,
  ForgotPasswordResponseSchema,
  // Google OAuth2
  type GoogleAuthUrlResponse,
  type GoogleAuthUrlResponseData,
  GoogleAuthUrlResponseDataSchema,
  GoogleAuthUrlResponseSchema,
  type GoogleCallbackResponseData,
  GoogleCallbackResponseSchema,
  type InterestGroup,
  InterestGroupSchema,
  type KarmaDistribution,
  KarmaDistributionSchema,
  // Types
  type LoginRequest,
  LoginRequestSchema,
  type LoginResponse,
  type LoginResponseData,
  LoginResponseDataSchema,
  LoginResponseSchema,
  type RefreshTokenRequest,
  RefreshTokenRequestSchema,
  type RefreshTokenResponse,
  RefreshTokenResponseSchema,
  type RequestOTPRequest,
  RequestOTPRequestSchema,
  RequestOTPResponseSchema,
  type ResetPasswordRequest,
  ResetPasswordRequestSchema,
  ResetPasswordResponseSchema,
  type UserProfile,
  type UserProfileResponse,
  UserProfileResponseSchema,
  UserProfileSchema,
  type VerifyResetTokenResponse,
  VerifyResetTokenResponseSchema,
} from "./auth.schema";
// Registration schemas and types
export {
  // Company signup
  type CompanySignupRequest,
  CompanySignupRequestSchema,
  type CompanySignupResponse,
  type CompanySignupResponseData,
  CompanySignupResponseSchema,
  type EmailVerificationRequest,
  EmailVerificationRequestSchema,
  type EmailVerificationResponse,
  EmailVerificationResponseSchema,
  type IntegrationData,
  IntegrationDataSchema,
  type ReferralData,
  ReferralDataSchema,
  type RegisterInterestData,
  RegisterInterestDataSchema,
  type RegisterRequest,
  RegisterRequestSchema,
  type RegisterResponse,
  type RegisterResponseData,
  RegisterResponseSchema,
  // Types
  type RegisterUserData,
  // Schemas
  RegisterUserDataSchema,
} from "./register.schema";
