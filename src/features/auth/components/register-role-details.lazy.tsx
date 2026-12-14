"use client";

/**
 * The sign-up details step, loaded only when the user reaches it.
 *
 * 📍 src/features/auth/components/register-role-details.lazy.tsx
 *
 * The details form is most of /register's code, and the first two steps (basic details and
 * role choice) don't need it. Loading it on demand keeps /register's first load inside its
 * bundle budget (issue 0029). Import its types from "./register-role-details" with
 * `export type`, which is erased, so nothing else pulls the form into the first load.
 */
import dynamic from "next/dynamic";
import { Spinner } from "@/components/ui/spinner";

export const RegisterRoleDetails = dynamic(
  () =>
    import("./register-role-details").then((mod) => mod.RegisterRoleDetails),
  {
    loading: () => (
      <div className="flex justify-center py-12" aria-busy="true">
        <Spinner />
      </div>
    ),
  },
);
