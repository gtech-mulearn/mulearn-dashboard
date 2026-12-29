import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import { fetchQseverseInfo, startDiscordConnect } from "../api/connect.api";
import type { QseverseInfo } from "../schemas/connect.schema";
import { connectKeys } from "./query-keys";

export function useQseverseInfo(muid?: string) {
  return useQuery<QseverseInfo>({
    queryKey: connectKeys.qsverse(muid),
    queryFn: () => {
      if (!muid) throw new Error("muid is required");
      return fetchQseverseInfo(muid);
    },
    enabled: !!muid,
  });
}

/**
 * Sends the browser to Discord's authorize page. The URL comes from the
 * backend so it carries a signed `state`; Discord returns to
 * /dashboard/connect-discord?code=…&state=….
 */
export function useStartDiscordConnect() {
  return useMutation({
    mutationFn: async () => {
      const url = await startDiscordConnect();
      window.location.href = url;
      return url;
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Couldn't open Discord. Please try again.",
        }),
      );
    },
  });
}
