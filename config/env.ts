import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  /*
   * Server-side environment variables
   * ❗ These are NOT exposed to the browser
   */
  server: {
    BACKEND_URL: z.string().url().optional(),
  },

  client: {
    NEXT_PUBLIC_DJANGO_API_URL: z.string().url(),
    NEXT_PUBLIC_DISCORD_AUTH_URL: z.string().url(),
    // Optional. Error reporting stays off unless it is set. Empty counts as unset, as CI passes
    // an empty string when the repository variable doesn't exist.
    NEXT_PUBLIC_SENTRY_DSN: z
      .union([z.literal(""), z.string().url()])
      .optional(),
    // Optional. "on" turns on the API client's own time limits (issue 0022): 12 s for most reads,
    // 32 s on admin paths and for mutations, longer for uploads. Leave it unset until nginx serves
    // the API (backend issues 0045 and 0047): before that a read can take longer than 12 s and still
    // work. Gateway timeouts are handled either way. Empty counts as unset, as for the DSN.
    NEXT_PUBLIC_CLIENT_TIMEOUTS: z
      .union([z.literal(""), z.enum(["on", "off"])])
      .optional(),
  },

  runtimeEnv: {
    BACKEND_URL: process.env.BACKEND_URL,
    NEXT_PUBLIC_DJANGO_API_URL: process.env.NEXT_PUBLIC_DJANGO_API_URL,
    NEXT_PUBLIC_DISCORD_AUTH_URL: process.env.NEXT_PUBLIC_DISCORD_AUTH_URL,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_CLIENT_TIMEOUTS: process.env.NEXT_PUBLIC_CLIENT_TIMEOUTS,
  },

  /*
   * Skip validation during build (optional)
   * Useful in CI or Docker
   */
  skipValidation: false,
});
