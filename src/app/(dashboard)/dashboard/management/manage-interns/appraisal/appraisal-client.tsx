"use client";

import { ClipboardCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppraisalOverdueCount } from "@/features/intern";
import { AppraisalList } from "./components/appraisal-list";
import { LeadReport } from "./components/lead-report";

export function AppraisalPageClient() {
  const { data: counts } = useAppraisalOverdueCount(true);

  return (
    <div className="w-full space-y-4">
      <div>
        <h2 className="flex items-center gap-3 text-2xl font-bold text-foreground">
          <ClipboardCheck className="h-8 w-8 text-brand-blue" />
          Intern Appraisal
        </h2>
        <p className="mt-1 text-muted-foreground">
          Decide the karma for tasks the Leads have verified.
        </p>
      </div>

      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">
            Queue
            {!!counts?.pending && (
              <Badge variant="secondary">{counts.pending}</Badge>
            )}
            {!!counts?.overdue && (
              <Badge variant="destructive">{counts.overdue} overdue</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="appraised">Appraised</TabsTrigger>
          <TabsTrigger value="leads">Lead report</TabsTrigger>
        </TabsList>
        <TabsContent value="queue">
          <AppraisalList status="PENDING" />
        </TabsContent>
        <TabsContent value="appraised">
          <AppraisalList status="APPROVED" />
        </TabsContent>
        <TabsContent value="leads">
          <LeadReport />
        </TabsContent>
      </Tabs>
    </div>
  );
}
