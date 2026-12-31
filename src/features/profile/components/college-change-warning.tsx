"use client";

import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePermissions } from "@/hooks/use-permissions";
import { CAMPUS_SCORE_LEAD_ROLES } from "@/lib/auth/roles";

/** Shown only to a Campus Lead: the backend drops the role on a college move. */
export function CollegeChangeWarning() {
  const { hasRole } = usePermissions();
  if (!hasRole(CAMPUS_SCORE_LEAD_ROLES)) return null;
  return (
    <Alert variant="destructive">
      <AlertTriangle />
      <AlertTitle>You will lose your Campus Lead role</AlertTitle>
      <AlertDescription>
        Moving to a different college removes it, and switching back later does
        not return it.
      </AlertDescription>
    </Alert>
  );
}
