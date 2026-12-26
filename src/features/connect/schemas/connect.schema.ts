import { z } from "zod";

export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    hasError: z.boolean(),
    statusCode: z.number(),
    message: z.record(z.string(), z.array(z.string())).optional(),
    response: dataSchema,
  });

export const UserInfoSchema = z.object({
  muid: z.string(),
  full_name: z.string(),
  email: z.string(),
  mobile: z.string().nullable(),
  gender: z.string().nullable(),
  dob: z.string().nullable(),
  exist_in_guild: z.boolean(),
  joined: z.string(),
  roles: z.array(z.string()),
  profile_pic: z.string().nullable(),
  dynamic_type: z.array(z.string()),
  user_domains: z.array(z.string()),
  user_endgoals: z.array(z.string()),
  interested_in_work: z.boolean(),
  interested_in_gig_work: z.boolean(),
});

export const UserInfoResponseSchema = ApiResponseSchema(UserInfoSchema);

export const QseverseInfoSchema = z.object({
  dids: z.array(z.string()),
});

export const QseverseInfoResponseSchema = ApiResponseSchema(QseverseInfoSchema);

export type UserInfo = z.infer<typeof UserInfoSchema>;
export type UserInfoResponse = z.infer<typeof UserInfoResponseSchema>;

export type QseverseInfo = z.infer<typeof QseverseInfoSchema>;
export type QseverseInfoResponse = z.infer<typeof QseverseInfoResponseSchema>;

/**
 * `GET register/connect-discord/start/`: Discord's authorize page for the
 * caller, with a signed `state` valid ten minutes (mulearn-rs
 * crates/accounts/src/discord.rs `start`, which always builds it on
 * `AUTHORIZE`, https://discord.com/oauth2/authorize). Only an https URL on
 * discord.com is followed.
 */
export const DiscordConnectStartSchema = z.object({
  url: z.url({ protocol: /^https$/, hostname: /^discord\.com$/ }),
});

export const DiscordConnectStartResponseSchema = z.object({
  response: DiscordConnectStartSchema,
});

export type DiscordConnectStart = z.infer<typeof DiscordConnectStartSchema>;
