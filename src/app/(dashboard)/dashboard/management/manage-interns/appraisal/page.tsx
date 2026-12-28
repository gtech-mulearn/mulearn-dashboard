import { INTERN_APPRAISAL_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { AppraisalPageClient } from "./appraisal-client";

export const metadata = {
  title: "Intern Appraisal | Management",
};

export default async function Page() {
  await requireRole(INTERN_APPRAISAL_ROLES);
  return <AppraisalPageClient />;
}
