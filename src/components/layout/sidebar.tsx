"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Building2,
  Contact,
  KanbanSquare,
  CheckSquare,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/hooks/use-current-user";
import { BrandMark } from "@/components/shared/brand-mark";
import { useI18n } from "@/lib/i18n/language-provider";
import type { TKey } from "@/lib/i18n/dictionaries";

const NAV_ITEMS: { href: string; label: TKey; icon: React.ElementType }[] = [
  { href: "/dashboard", label: "nav.dashboard", icon: LayoutDashboard },
  { href: "/leads", label: "nav.leads", icon: Users },
  { href: "/customers", label: "nav.customers", icon: Contact },
  { href: "/companies", label: "nav.companies", icon: Building2 },
  { href: "/deals", label: "nav.pipeline", icon: KanbanSquare },
  { href: "/tasks", label: "nav.tasks", icon: CheckSquare },
];

export function Sidebar({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const profile = useCurrentUser();
  const { t, tEnum } = useI18n();

  const items = [
    ...NAV_ITEMS,
    ...(profile.role === "admin" ? [{ href: "/settings", label: "nav.settings" as TKey, icon: Settings }] : []),
  ];

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} aria-hidden="true" />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-50 flex w-64 flex-col border-e border-border bg-surface transition-transform lg:static lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full rtl:max-lg:translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/dashboard">
            <BrandMark layout="inline" size="sm" />
          </Link>
          <button className="lg:hidden" onClick={onClose} aria-label={t("nav.closeMenu")}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border p-4 text-xs text-muted-foreground">
          {t("nav.signedInAs")} <span className="font-medium text-foreground">{profile.full_name}</span>
          <div className="mt-0.5">{tEnum("role", profile.role)}</div>
        </div>
      </aside>
    </>
  );
}
