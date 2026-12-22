"use client";

import { useQuery } from "@tanstack/react-query";
import { Users, KanbanSquare, Trophy, XCircle, DollarSign, Scale } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { MonthlySalesChart } from "@/components/dashboard/monthly-sales-chart";
import { RecentActivities } from "@/components/dashboard/recent-activities";
import { UpcomingTasks } from "@/components/dashboard/upcoming-tasks";
import { CardSkeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import { useCurrentUser } from "@/hooks/use-current-user";
import type { ActivityWithCreator, TaskWithRelations } from "@/types/api";
import { useI18n } from "@/lib/i18n/language-provider";

interface DashboardData {
  totalLeads: number;
  activeDeals: number;
  wonDeals: number;
  lostDeals: number;
  weightedValue: number;
  revenue: number;
  monthlySales: { label: string; value: number }[];
  recentActivities: ActivityWithCreator[];
  upcomingTasks: TaskWithRelations[];
}

export default function DashboardPage() {
  const profile = useCurrentUser();
  const { t } = useI18n();
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: () => fetch("/api/dashboard").then((r) => r.json()),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{t("dashboard.welcome", { name: profile.full_name.split(" ")[0] })}</h1>
        <p className="text-sm text-muted-foreground">{t("dashboard.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {isLoading || !data ? (
          Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
        ) : (
          <>
            <StatCard label={t("dashboard.totalLeads")} value={String(data.totalLeads)} icon={Users} />
            <StatCard label={t("dashboard.activeDeals")} value={String(data.activeDeals)} icon={KanbanSquare} />
            <StatCard label={t("dashboard.wonDeals")} value={String(data.wonDeals)} icon={Trophy} tone="success" />
            <StatCard label={t("dashboard.lostDeals")} value={String(data.lostDeals)} icon={XCircle} tone="danger" />
            <StatCard label={t("dashboard.weightedValue")} value={formatCurrency(data.weightedValue)} icon={Scale} />
            <StatCard label={t("dashboard.revenue")} value={formatCurrency(data.revenue)} icon={DollarSign} tone="success" />
          </>
        )}
      </div>

      {data && (
        <>
          <MonthlySalesChart data={data.monthlySales} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <RecentActivities activities={data.recentActivities} />
            <UpcomingTasks tasks={data.upcomingTasks} />
          </div>
        </>
      )}
    </div>
  );
}
