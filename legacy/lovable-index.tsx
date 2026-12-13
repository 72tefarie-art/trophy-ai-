import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  DAILY_TASKS,
  WEEKLY_TASKS,
  BIWEEKLY_TASKS,
  MONTHLY_TASKS,
  WEEKS,
  BIWEEKLY_PERIODS,
  MONTHS,
} from "@/lib/tracker-data";
import { DailyTab } from "@/components/tracker/DailyTab";
import { WeeklyTab } from "@/components/tracker/WeeklyTab";
import { BiweeklyTab } from "@/components/tracker/BiweeklyTab";
import { MonthlyTab } from "@/components/tracker/MonthlyTab";
import { DashboardTab } from "@/components/tracker/DashboardTab";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Trophy Beauty Tracker — June 7 to Dec 31, 2026" },
      {
        name: "description",
        content:
          "A luxe beauty maintenance tracker for daily, weekly, biweekly, and monthly rituals from June 7 to December 31, 2026.",
      },
      { property: "og:title", content: "Trophy Beauty Tracker" },
      {
        property: "og:description",
        content: "Track your daily, weekly, biweekly, and monthly beauty rituals.",
      },
    ],
  }),
  component: TrackerPage,
});

const TABS = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "biweekly", label: "Biweekly" },
  { id: "monthly", label: "Monthly" },
  { id: "dashboard", label: "Dashboard" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function TrackerPage() {
  const [tab, setTab] = useState<TabId>("daily");

  const [daily] = useLocalStorage<Record<string, boolean>>("tbt:daily", {});
  const [weekly] = useLocalStorage<Record<string, boolean>>("tbt:weekly", {});
  const [biweekly] = useLocalStorage<Record<string, boolean>>("tbt:biweekly", {});
  const [monthly] = useLocalStorage<Record<string, boolean>>("tbt:monthly", {});

  const overallPct = useMemo(() => {
    const dailyTotal = WEEKS * 7 * DAILY_TASKS.length;
    const weeklyTotal = WEEKS * WEEKLY_TASKS.length;
    const biTotal = BIWEEKLY_PERIODS * BIWEEKLY_TASKS.length;
    const moTotal = MONTHS.length * MONTHLY_TASKS.length;
    const count = (obj: Record<string, boolean>) =>
      Object.values(obj).filter(Boolean).length;
    const total = dailyTotal + weeklyTotal + biTotal + moTotal;
    const done = count(daily) + count(weekly) + count(biweekly) + count(monthly);
    return Math.round((done / total) * 100);
  }, [daily, weekly, biweekly, monthly]);

  return (
    <div className="min-h-screen">
      <div
        className="fixed top-0 left-0 right-0 z-40 bg-gradient-to-r from-gold via-gold-soft to-gold transition-all"
        style={{ height: 3, width: `${overallPct}%` }}
        aria-hidden
      />

      <header className="border-b border-border bg-background/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
          <div className="flex items-baseline justify-between flex-wrap gap-2">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl text-cream">
                Trophy <span className="text-gold">Beauty</span> Tracker
              </h1>
              <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground mt-1">
                June 7 — December 31, 2026
              </p>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                Overall
              </div>
              <div className="font-display text-2xl text-gold">{overallPct}%</div>
            </div>
          </div>

          <nav
            className="mt-5 flex gap-1 overflow-x-auto -mx-1 px-1 pb-1"
            role="tablist"
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "px-4 py-2 text-sm font-medium uppercase tracking-widest rounded-full whitespace-nowrap transition-all border",
                  tab === t.id
                    ? "bg-gold text-ink border-gold shadow-[0_4px_20px_-4px_color-mix(in_oklab,var(--gold)_60%,transparent)]"
                    : "border-border text-muted-foreground hover:text-cream hover:border-cream/40",
                )}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-24">
        {tab === "daily" && <DailyTab />}
        {tab === "weekly" && <WeeklyTab />}
        {tab === "biweekly" && <BiweeklyTab />}
        {tab === "monthly" && <MonthlyTab />}
        {tab === "dashboard" && <DashboardTab />}
      </main>

      <footer className="border-t border-border py-6 text-center">
        <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          ✦ Made for the version of you that's coming ✦
        </p>
      </footer>
    </div>
  );
}
