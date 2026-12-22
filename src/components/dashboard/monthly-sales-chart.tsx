"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/language-provider";

export function MonthlySalesChart({ data }: { data: { label: string; value: number }[] }) {
  const { t, tEnum, dir } = useI18n();
  const rtl = dir === "rtl";
  // The API sends en-US short month names ("Jan"); translate them for display only.
  const rows = data.map((d) => ({ ...d, label: tEnum("month", d.label) }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dashboard.monthlySales")}</CardTitle>
      </CardHeader>
      <CardContent className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 10, right: rtl ? 0 : 10, left: rtl ? 10 : 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
            <XAxis
              dataKey="label"
              reversed={rtl}
              tick={{ fontSize: 12 }}
              stroke="currentColor"
              className="text-muted-foreground"
            />
            <YAxis
              orientation={rtl ? "right" : "left"}
              tick={{ fontSize: 12 }}
              stroke="currentColor"
              className="text-muted-foreground"
              tickFormatter={(v) => formatCurrency(Number(v))}
              width={70}
            />
            <Tooltip
              formatter={(value) => formatCurrency(Number(value))}
              contentStyle={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Bar dataKey="value" name={t("dashboard.sales")} fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
