import {
  BookOpen,
  CalendarOff,
  CheckCircle2,
  Clock,
  LineChart,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";

const QUESTS = [
  {
    title: "Daily Timesheet",
    description: "Log today's work (or yesterday's)",
    href: "/dashboard/intern/timesheet",
    icon: Clock,
    card: "border-brand-blue/25 hover:border-brand-blue/60",
    iconBg: "bg-brand-blue/10",
    iconColor: "text-brand-blue",
    titleHover: "group-hover:text-brand-blue",
  },
  {
    title: "Task Tracker",
    description: "Track assigned duties and progress",
    href: "/dashboard/intern/tasks",
    icon: CheckCircle2,
    card: "border-success/25 hover:border-success/60",
    iconBg: "bg-success/10",
    iconColor: "text-success",
    titleHover: "group-hover:text-success",
  },
  {
    title: "Monthly Review",
    description: "Reflect on your month during the review window",
    href: "/dashboard/intern/monthly-review",
    icon: LineChart,
    card: "border-brand-purple/25 hover:border-brand-purple/60",
    iconBg: "bg-brand-purple/10",
    iconColor: "text-brand-purple",
    titleHover: "group-hover:text-brand-purple",
  },
  {
    title: "Leave Desk",
    description: "Apply for leave and view your leave history",
    href: "/dashboard/intern/leave",
    icon: CalendarOff,
    card: "border-warning/25 hover:border-warning/60",
    iconBg: "bg-warning/10",
    iconColor: "text-warning",
    titleHover: "group-hover:text-warning",
  },
  {
    title: "My Team",
    description: "View your team members",
    href: "/dashboard/intern/team",
    icon: Users,
    card: "border-chart-3/25 hover:border-chart-3/60",
    iconBg: "bg-chart-3/10",
    iconColor: "text-chart-3",
    titleHover: "group-hover:text-chart-3",
  },
  {
    title: "Playbook",
    description: "Unlock new skills & secret strategies",
    href: "https://mulearn.org/r/internplaybook",
    external: true,
    icon: BookOpen,
    card: "border-chart-5/25 hover:border-chart-5/60",
    iconBg: "bg-chart-5/10",
    iconColor: "text-chart-5",
    titleHover: "group-hover:text-chart-5",
  },
];

export function ActiveQuests() {
  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {QUESTS.map(
          ({ title, description, href, external, icon: Icon, ...tone }) => (
            <Link
              key={href}
              href={href}
              {...(external && {
                target: "_blank",
                rel: "noopener noreferrer",
              })}
            >
              <Card
                className={`h-full border-2 ${tone.card} transition-all cursor-pointer group shadow-lg`}
              >
                <CardContent className="p-6 flex flex-col items-center text-center gap-4">
                  <div
                    className={`p-4 ${tone.iconBg} rounded-2xl group-hover:scale-110 transition-transform`}
                  >
                    <Icon className={`w-8 h-8 ${tone.iconColor}`} />
                  </div>
                  <div>
                    <h4
                      className={`font-semibold text-lg ${tone.titleHover} transition-colors`}
                    >
                      {title}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-1 font-medium">
                      {description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ),
        )}
      </div>
    </div>
  );
}
