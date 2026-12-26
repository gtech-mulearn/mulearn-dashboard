import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import {
  DiscordConnectStartResponseSchema,
  type QseverseInfo,
  QseverseInfoResponseSchema,
} from "../schemas/connect.schema";

export const fetchQseverseInfo = async (
  muid: string,
): Promise<QseverseInfo> => {
  const res = await apiClient.get(
    endpoints.qseverse.connectedUsers(muid),
    QseverseInfoResponseSchema,
  );
  if (res.hasError || !res.response) {
    throw new Error(
      res.message?.general?.[0] || "Failed to fetch Qsverse info",
    );
  }
  return res.response as QseverseInfo;
};

/**
 * Discord's authorize URL for the signed-in user. It carries a signed
 * `state` bound to them, valid ten minutes (mulearn-rs
 * crates/accounts/src/discord.rs `start`). Anything but an https URL on
 * discord.com is refused, so a bad answer cannot send the browser elsewhere.
 */
export const startDiscordConnect = async (): Promise<string> => {
  const res = await apiClient.get(
    endpoints.register.connectDiscordStart,
    DiscordConnectStartResponseSchema,
    { strictSchema: true },
  );
  return res.response.url;
};

/**
 * Links the Discord account Discord sent back. Rust checks that `state` was
 * issued to this user by `startDiscordConnect` (W2-REG-26).
 */
export const connectDiscord = async (
  code: string,
  state: string,
): Promise<void> => {
  await apiClient.get(
    `${endpoints.register.connectDiscord}?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`,
  );
};
