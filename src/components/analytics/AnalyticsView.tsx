"use client";

import { Activity, ArrowDownRight, ArrowUpRight, ChartNoAxesCombined, Clock3, Wallet } from "lucide-react";
import { formatPaise } from "@/lib/calculations/money";
import type { AnalyticsData, Trip } from "@/types/trips";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";

const colors = ["#6c70c9", "#d18b50", "#3d9d8b", "#c45e76", "#8b69b5", "#a9b5b2"];

function maxOrOne(values: number[]): number {
  return Math.max(...values, 1);
}

export function AnalyticsView({ trip, analytics }: { trip: Trip; analytics: AnalyticsData | null }) {
  const expenses = trip.expenses ?? [];
  if (!expenses.length || !analytics) {
    return (
      <div className="view-stack">
        <section className="page-intro-row"><div><span className="section-kicker">THE STORY BEHIND THE NUMBERS</span><h1>Trip insights</h1><p>Useful patterns, built from real trip data.</p></div></section>
        <section className="surface-card analytics-empty-panel"><EmptyState title="Let the journey add up" description="Once the group logs a few expenses, you’ll see where the budget went and how each person contributed." illustration="receipt" /></section>
      </div>
    );
  }

  const dailyMax = maxOrOne(analytics.dailySpend.map(({ amountPaise }) => amountPaise));
  const categoryMax = maxOrOne(analytics.categoryBreakdown.map(({ amountPaise }) => amountPaise));
  const paidMax = maxOrOne(analytics.participantBalances.map(({ paidPaise }) => paidPaise));
  const actualMax = maxOrOne(analytics.participantBalances.map(({ sharePaise }) => sharePaise));
  const chartWidth = Math.max(400, analytics.dailySpend.length * 76);
  const chartHeight = 210;
  const points = analytics.dailySpend.map((entry, index) => {
    const x = analytics.dailySpend.length === 1 ? chartWidth / 2 : 22 + (index * (chartWidth - 44)) / (analytics.dailySpend.length - 1);
    const y = chartHeight - 22 - (entry.amountPaise / dailyMax) * (chartHeight - 48);
    return { ...entry, x, y };
  });
  const areaPath =
    points.length > 1
      ? `M ${points[0].x} ${chartHeight - 20} L ${points.map(({ x, y }) => `${x} ${y}`).join(" L ")} L ${points[points.length - 1].x} ${chartHeight - 20} Z`
      : "";
  const linePath = points.length > 1 ? `M ${points.map(({ x, y }) => `${x} ${y}`).join(" L ")}` : "";

  return (
    <div className="view-stack">
      <section className="page-intro-row">
        <div><span className="section-kicker">THE STORY BEHIND THE NUMBERS</span><h1>Trip insights</h1><p>Patterns to remember for the next adventure.</p></div>
        <span className="analytics-trip-tag"><Activity size={14} /> {trip.name}</span>
      </section>

      <section className="analytics-kpi-grid">
        <article className="surface-card analytics-kpi">
          <span className="analytics-kpi-icon"><Wallet size={17} /></span><span className="metric-label">TOTAL SPENDING</span>
          <strong>{formatPaise(analytics.totalSpendPaise)}</strong><small>Across {expenses.length} logged expenses</small>
        </article>
        <article className="surface-card analytics-kpi">
          <span className="analytics-kpi-icon analytics-icon-amber"><Clock3 size={17} /></span><span className="metric-label">AVERAGE PER DAY</span>
          <strong>{formatPaise(analytics.averageDailySpendPaise)}</strong><small>Based on the trip dates</small>
        </article>
        <article className="surface-card analytics-kpi">
          <span className="analytics-kpi-icon analytics-icon-pink"><ChartNoAxesCombined size={17} /></span><span className="metric-label">LARGEST RECEIPT</span>
          <strong>{formatPaise(analytics.highestExpense?.amountPaise ?? 0)}</strong><small>{analytics.highestExpense?.title ?? "No expenses"}</small>
        </article>
        <article className="surface-card analytics-kpi">
          <span className="analytics-kpi-icon analytics-icon-green"><Activity size={17} /></span><span className="metric-label">SETTLED</span>
          <strong>{analytics.settlementCompletionPercent}%</strong><small>Of the original balances</small>
        </article>
      </section>

      <div className="analytics-grid">
        <section className="surface-card chart-card daily-chart-card">
          <div className="section-heading">
            <div><span className="section-kicker">SPENDING OVER TIME</span><h2>Daily trip spend</h2></div>
            <span className="chart-caption">AMOUNT / DAY</span>
          </div>
          <div className="chart-scroll">
            <svg className="daily-chart" viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-label="Daily spending area chart">
              <defs><linearGradient id="spendArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7476cb" stopOpacity=".24" /><stop offset="100%" stopColor="#7476cb" stopOpacity=".015" /></linearGradient></defs>
              {[0, 1, 2, 3].map((line) => {
                const y = 16 + (line * (chartHeight - 40)) / 3;
                return <line key={line} x1="0" x2={chartWidth} y1={y} y2={y} className="chart-grid-line" />;
              })}
              {areaPath ? <path d={areaPath} fill="url(#spendArea)" /> : null}
              {linePath ? <path d={linePath} className="chart-line" /> : null}
              {points.map((point) => (
                <g key={point.date}>
                  <circle cx={point.x} cy={point.y} r="5" className="chart-point"><title>{point.date}: {formatPaise(point.amountPaise)}</title></circle>
                  <text x={point.x} y={chartHeight - 3} textAnchor="middle" className="chart-axis-label">{new Date(`${point.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</text>
                </g>
              ))}
              {points.length === 1 ? <text x={points[0].x} y={points[0].y - 14} textAnchor="middle" className="chart-axis-label">{formatPaise(points[0].amountPaise)}</text> : null}
            </svg>
          </div>
        </section>

        <section className="surface-card chart-card category-chart-card">
          <div className="section-heading"><div><span className="section-kicker">BY CATEGORY</span><h2>Where it went</h2></div></div>
          <div className="category-bars">
            {analytics.categoryBreakdown.map((item, index) => (
              <div className="category-bar-row" key={item.category}>
                <div className="category-bar-label"><span><i style={{ background: colors[index % colors.length] }} />{item.category}</span><strong>{formatPaise(item.amountPaise)}</strong></div>
                <div className="category-bar-track"><span style={{ width: `${(item.amountPaise / categoryMax) * 100}%`, background: colors[index % colors.length] }} /></div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="surface-card chart-card participant-chart-card">
        <div className="section-heading"><div><span className="section-kicker">PAID VS. ACTUAL SHARE</span><h2>Everyone’s contribution</h2></div><div className="chart-legend-pills"><span><i className="legend-paid" /> Paid</span><span><i className="legend-share" /> Actual share</span></div></div>
        <div className="participant-comparison">
          {analytics.participantBalances.map((balance) => (
            <div className="participant-compare-row" key={balance.participantId}>
              <div className="participant-compare-name"><Avatar name={balance.name ?? "Friend"} size="sm" /><strong>{balance.name}</strong></div>
              <div className="compare-bars">
                <div className="compare-bar-row"><span className="compare-bar-label">Paid</span><span className="compare-track"><i className="compare-paid-bar" style={{ width: `${Math.max(3, (balance.paidPaise / paidMax) * 100)}%` }} /></span><strong>{formatPaise(balance.paidPaise)}</strong></div>
                <div className="compare-bar-row"><span className="compare-bar-label">Share</span><span className="compare-track"><i className="compare-share-bar" style={{ width: `${Math.max(3, (balance.sharePaise / actualMax) * 100)}%` }} /></span><strong>{formatPaise(balance.sharePaise)}</strong></div>
              </div>
              <span className={`compare-net ${balance.netPaise >= 0 ? "is-credit" : "is-debit"}`}>
                {balance.netPaise > 0 ? <ArrowUpRight size={14} /> : balance.netPaise < 0 ? <ArrowDownRight size={14} /> : null}
                {balance.netPaise > 0 ? `Gets back ${formatPaise(balance.netPaise)}` : balance.netPaise < 0 ? `Owes ${formatPaise(Math.abs(balance.netPaise))}` : "Settled"}
              </span>
            </div>
          ))}
        </div>
        <p className="table-footnote">Bars share a common scale within each measure; every amount is derived from the trip ledger.</p>
      </section>
    </div>
  );
}
