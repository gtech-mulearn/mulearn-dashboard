"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/use-permissions";
import { hasIgClusterLeadRole, ROLES } from "@/lib/auth/roles";
import {
  IG_CLUSTER_LABELS,
  IG_CLUSTERS,
  type IgCluster,
} from "../../schemas/ig-tasks.schema";
import {
  TASK_VERIFICATION_SOURCE_LABELS,
  TASK_VERIFICATION_SOURCES,
  type TaskApprovalStatus,
  type TaskVerificationSource,
} from "../../schemas/task-verification.schema";
import { TaskVerificationTable } from "./task-verification-table";

export function TaskVerificationView() {
  const { roles, hasRole } = usePermissions();
  const isAdmin = hasRole([ROLES.ADMIN]);
  const isClusterLeadOnly = !isAdmin && hasIgClusterLeadRole(roles);

  const [sourceFilter, setSourceFilter] = useState<
    TaskVerificationSource | "all"
  >("all");
  const [clusterFilter, setClusterFilter] = useState<IgCluster | "all">("all");
  const [activeTab, setActiveTab] = useState<TaskApprovalStatus>("pending");

  const resolvedSource = sourceFilter === "all" ? undefined : sourceFilter;
  const resolvedCluster = clusterFilter === "all" ? undefined : clusterFilter;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span>Task Verification</span>
            {isClusterLeadOnly && (
              <Badge variant="secondary" className="text-xs">
                Scoped to your cluster
              </Badge>
            )}
          </span>
        }
        description={
          isClusterLeadOnly
            ? "Review and verify IG tasks submitted within your cluster."
            : "Review and approve tasks submitted by IG Leads, mentors, and companies."
        }
        action={
          <div className="flex flex-wrap items-center gap-3">
            <Select
              value={clusterFilter}
              onValueChange={(val) =>
                setClusterFilter(val as IgCluster | "all")
              }
            >
              <SelectTrigger className="w-full max-w-[160px] sm:w-[160px] bg-background border-border text-foreground">
                <SelectValue placeholder="All Clusters" />
              </SelectTrigger>
              <SelectContent
                position="popper"
                className="bg-card text-foreground border border-border"
              >
                <SelectItem value="all">All Clusters</SelectItem>
                {IG_CLUSTERS.map((cluster) => (
                  <SelectItem key={cluster} value={cluster}>
                    {IG_CLUSTER_LABELS[cluster]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={sourceFilter}
              onValueChange={(val) =>
                setSourceFilter(val as TaskVerificationSource | "all")
              }
            >
              <SelectTrigger className="w-full max-w-[180px] sm:w-[180px] bg-background border-border text-foreground">
                <SelectValue placeholder="Filter by Submitter..." />
              </SelectTrigger>
              <SelectContent
                position="popper"
                className="bg-card text-foreground border border-border"
              >
                <SelectItem value="all">All Submitters</SelectItem>
                {TASK_VERIFICATION_SOURCES.map((source) => (
                  <SelectItem key={source} value={source}>
                    {TASK_VERIFICATION_SOURCE_LABELS[source]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as TaskApprovalStatus)}
        className="w-full"
      >
        <TabsList className="bg-muted border border-border/60">
          <TabsTrigger
            value="pending"
            className="data-[state=active]:bg-background"
          >
            Pending
          </TabsTrigger>
          <TabsTrigger
            value="approved"
            className="data-[state=active]:bg-background"
          >
            Approved
          </TabsTrigger>
          <TabsTrigger
            value="changes_requested"
            className="data-[state=active]:bg-background"
          >
            Changes requested
          </TabsTrigger>
          <TabsTrigger
            value="rejected"
            className="data-[state=active]:bg-background"
          >
            Rejected
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          <TaskVerificationTable
            status="pending"
            source={resolvedSource}
            cluster={resolvedCluster}
          />
        </TabsContent>

        <TabsContent value="approved" className="mt-4">
          <TaskVerificationTable
            status="approved"
            source={resolvedSource}
            cluster={resolvedCluster}
          />
        </TabsContent>

        <TabsContent value="changes_requested" className="mt-4">
          <TaskVerificationTable
            status="changes_requested"
            source={resolvedSource}
            cluster={resolvedCluster}
          />
        </TabsContent>

        <TabsContent value="rejected" className="mt-4">
          <TaskVerificationTable
            status="rejected"
            source={resolvedSource}
            cluster={resolvedCluster}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
