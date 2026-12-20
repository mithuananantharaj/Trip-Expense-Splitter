"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleHelp,
  Clock3,
  MapPin,
  Plus,
  ReceiptText,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import type { CSSProperties } from "react";
import { formatPaise } from "@/lib/calculations/money";
import { formatDateRange } from "@/lib/money-input";
import type { AnalyticsData, Balance, Expense, Transfer, Trip } from "@/types/trips";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";

const categoryColors: Record<string, string> = {
  Food: "#d18b50",
  Transport: "#6d75d4",
  Accommodation: "#3d9d8b",
  Shopping: "#c45e76",
  Activities: "#8b69b5",
  Other: "#a9b5b2",
};

function balanceStatus(netPaise: number): string {
  if (netPaise > 0) return `Gets back ${formatPaise(netPaise)}`;
  if (netPaise < 0) return `Owes ${formatPaise(Math.abs(netPaise))}`;
  return "Settled";
}

function categoryGradient(data: AnalyticsData | null): string {
  const entries = data?.categoryBreakdown ?? [];
  const total = entries.reduce((sum, item) => sum + item.amountPaise, 0);
  if (total === 0) return "conic-gradient(#e9ebe5 0 100%)";
  let position = 0;
  const stops = entries.map((item) => {
    const start = position;
    position += (item.amountPaise / total) * 100;
    return `${categoryColors[item.category] ?? categoryColors.Other} ${start}% ${position}%`;
  });
  return `conic-gradient(${stops.join(", ")})`;
}

export function OverviewView({
  trip,
  balances,
  transfers,
  analytics,
  onAddExpense,
  onEditTrip,
  onAddParticipant,
  onOpenSettlements,
  onOpenExpenses,
  onEditExpense,
  onDeleteExpense,
}: {
  trip: Trip;
  balances: Balance[];
  transfers: Transfer[];
  analytics: AnalyticsData | null;
  onAddExpense: () => void;
  onEditTrip: () => void;
  onAddParticipant: () => void;
  onOpenSettlements: () => void;
  onOpenExpenses: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}) {
  const expenses = trip.expenses ?? [];
  const totalSpend = expenses.reduce((sum, expense) => sum + expense.amountPaise, 0);
  const outstanding = balances
    .filter((balance) => balance.netPaise < 0)
    .reduce((sum, balance) => sum - balance.netPaise, 0);
  const paidCount = trip.participants.length;
  const latestExpenses = expenses.slice(0, 4);
  const health = analytics?.settlementCompletionPercent ?? 0;
  const healthLabel =
    expenses.length === 0
      ? "No expenses yet"
      : outstanding === 0
        ? "Fully settled"
        : health > 0
          ? "Partially settled"
          : "Settlements pending";
  const categoryStyle = { background: categoryGradient(analytics) };

  return (
    <div className="view-stack">
      <section className="trip-hero-panel">
        <div className="trip-hero-copy">
          <div className="eyebrow"><MapPin size={14} /> YOUR CURRENT ESCAPE</div>
          <h1>{trip.name}</h1>
          <p className="trip-destination"><MapPin size={15} /> {trip.destination}</p>
          <div className="trip-meta">
            <span><CalendarDays size={14} /> {formatDateRange(trip.startDate, trip.endDate)}</span>
            <span><Users size={14} /> {paidCount} travellers</span>
          </div>
          <div className="trip-hero-actions">
            <button type="button" className="button button-dark" onClick={onAddExpense}>
              <Plus size={17} /> Add expense
            </button>
            <button type="button" className="button button-glass" onClick={onEditTrip}>
              Trip details <ArrowRight size={15} />
            </button>
          </div>
        </div>
        <div className="trip-route-art" aria-label="Illustrated route through Arunachal Pradesh">
          <div className="route-sun" />
          <div className="route-mountain mountain-back" />
          <div className="route-mountain mountain-front" />
          <svg className="route-line" viewBox="0 0 340 190" role="img" aria-label="A winding route between Tawang and Bomdila">
            <path d="M22 145 C68 137 47 97 108 101 S169 137 187 101 S224 43 257 64 S290 100 318 39" />
            <circle cx="22" cy="145" r="5" /><circle cx="318" cy="39" r="6" />
          </svg>
          <span className="route-label route-start">Tawang</span>
          <span className="route-label route-end">Bomdila</span>
          <span className="route-stamp">27°35′N<br />ARUNACHAL</span>
          <span className="route-cloud cloud-one" />
          <span className="route-cloud cloud-two" />
        </div>
        <button className="hero-edit-link" type="button" onClick={onEditTrip}>Edit trip <ArrowUpRight size={14} /></button>
      </section>

      <section className="metric-grid" aria-label="Trip summary">
        <article className="metric-card metric-spend">
          <div className="metric-topline"><span className="metric-icon"><Wallet size={17} /></span><span className="metric-label">TOTAL SPENDING</span></div>
          <strong className="metric-value">{formatPaise(totalSpend)}</strong>
          <span className="metric-footnote">{expenses.length} recorded {expenses.length === 1 ? "expense" : "expenses"}</span>
          <span className="metric-doodle" aria-hidden="true">↗</span>
        </article>
        <article className="metric-card">
          <div className="metric-topline"><span className="metric-icon metric-icon-blue"><ReceiptText size={17} /></span><span className="metric-label">YOUR GROUP</span></div>
          <strong className="metric-value">{paidCount}<small> people</small></strong>
          <div className="metric-avatar-stack" aria-label={`${paidCount} trip participants`}>
            {trip.participants.slice(0, 5).map((person) => <Avatar key={person.id} name={person.name} size="sm" />)}
            {paidCount > 5 ? <span className="avatar-more">+{paidCount - 5}</span> : null}
          </div>
        </article>
        <article className="metric-card">
          <div className="metric-topline"><span className="metric-icon metric-icon-amber"><ArrowDownLeft size={17} /></span><span className="metric-label">LEFT TO SETTLE</span></div>
          <strong className="metric-value">{formatPaise(outstanding)}</strong>
          <span className="metric-footnote">{transfers.length} suggested {transfers.length === 1 ? "transfer" : "transfers"}</span>
        </article>
        <article className="metric-card metric-health-card">
          <div className="metric-topline"><span className="metric-icon metric-icon-green"><Check size={17} /></span><span className="metric-label">TRIP HEALTH</span></div>
          <div className="health-line">
            <div className="health-ring" style={{ "--progress": `${health}%` } as CSSProperties}>
              <span>{health}%</span>
            </div>
            <div><strong>{healthLabel}</strong><span>Based on actual repayments</span></div>
          </div>
        </article>
      </section>

      <div className="dashboard-grid">
        <div className="dashboard-main-column">
          <section className="surface-card balance-card">
            <div className="section-heading">
              <div><span className="section-kicker">THE BIG PICTURE</span><h2>Everyone’s balance</h2></div>
              <button type="button" className="text-button" onClick={onOpenSettlements}>Settle up <ArrowRight size={15} /></button>
            </div>
            {balances.length ? (
              <>
                <div className="balance-table-wrap">
                  <table className="balance-table">
                    <thead><tr><th scope="col">TRAVELLER</th><th scope="col">PAID</th><th scope="col">SHARE</th><th scope="col">BALANCE</th></tr></thead>
                    <tbody>
                      {balances.map((balance) => {
                        const person = trip.participants.find(({ id }) => id === balance.participantId);
                        return (
                          <tr key={balance.participantId}>
                            <th scope="row"><span className="table-person"><Avatar name={person?.name ?? "Friend"} size="sm" />{person?.name ?? "Friend"}</span></th>
                            <td data-label="Paid">{formatPaise(balance.paidPaise)}</td>
                            <td data-label="Share">{formatPaise(balance.sharePaise)}</td>
                            <td data-label="Net"><span className={`balance-status ${balance.netPaise > 0 ? "is-credit" : balance.netPaise < 0 ? "is-debit" : "is-even"}`}>{balanceStatus(balance.netPaise)}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="table-footnote"><CircleHelp size={13} /> Positive means they’re owed. Negative means they owe. All figures include recorded repayments.</p>
              </>
            ) : (
              <EmptyState title="The ledger is waiting" description="Add the first expense and TripSplit will keep everyone’s share in view." actionLabel="Add an expense" onAction={onAddExpense} illustration="receipt" />
            )}
          </section>

          <section className="surface-card recent-card">
            <div className="section-heading">
              <div><span className="section-kicker">THE PAPER TRAIL</span><h2>Recent expenses</h2></div>
              <button type="button" className="text-button" onClick={onOpenExpenses}>All expenses <ArrowRight size={15} /></button>
            </div>
            {latestExpenses.length ? (
              <div className="recent-list">
                {latestExpenses.map((expense) => (
                  <article className="recent-expense" key={expense.id}>
                    <div className={`expense-category-mark category-${expense.category.toLocaleLowerCase()}`}>
                      {expense.category === "Food" ? "✳" : expense.category === "Transport" ? "↗" : expense.category === "Accommodation" ? "⌂" : "◌"}
                    </div>
                    <div className="recent-expense-copy">
                      <strong>{expense.title}</strong>
                      <span>{expense.paidBy.name} paid · {expense.category}</span>
                    </div>
                    <div className="recent-expense-amount">{formatPaise(expense.amountPaise)}</div>
                    <div className="recent-expense-actions">
                      <button className="icon-button" type="button" onClick={() => onEditExpense(expense)} aria-label={`Edit ${expense.title}`}><span className="pencil-icon">✎</span></button>
                      <button className="icon-button" type="button" onClick={() => onDeleteExpense(expense)} aria-label={`Delete ${expense.title}`}><span className="trash-icon">×</span></button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState title="No receipts yet" description="Log a meal, ride or stay to start your trip ledger." actionLabel="Add an expense" onAction={onAddExpense} illustration="receipt" />
            )}
          </section>
        </div>

        <aside className="dashboard-side-column">
          <section className="surface-card spend-card">
            <div className="section-heading">
              <div><span className="section-kicker">WHERE IT WENT</span><h2>Spending mix</h2></div>
              <span className="tiny-period">ALL TRIP</span>
            </div>
            {totalSpend ? (
              <div className="spend-mix">
                <div className="donut-wrap">
                  <div className="donut-chart" style={categoryStyle} role="img" aria-label="Spending by category">
                    <div className="donut-hole"><strong>{formatPaise(totalSpend)}</strong><span>total spend</span></div>
                  </div>
                </div>
                <ul className="category-legend">
                  {(analytics?.categoryBreakdown ?? []).map((item) => (
                    <li key={item.category}>
                      <span className="legend-name"><i style={{ background: categoryColors[item.category] ?? categoryColors.Other }} />{item.category}</span>
                      <strong>{formatPaise(item.amountPaise)}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <EmptyState title="A blank canvas" description="Your category breakdown will appear after the first expense." illustration="receipt" />
            )}
          </section>

          <section className="surface-card members-card">
            <div className="section-heading">
              <div><span className="section-kicker">GOOD COMPANY</span><h2>The travellers</h2></div>
              <button type="button" className="icon-button add-member-button" onClick={onAddParticipant} aria-label="Add trip participant"><Plus size={17} /></button>
            </div>
            <div className="member-list">
              {trip.participants.map((person) => {
                const balance = balances.find(({ participantId }) => participantId === person.id);
                return (
                  <div className="member-row" key={person.id}>
                    <Avatar name={person.name} />
                    <span className="member-name">{person.name}</span>
                    <span className={`member-balance ${balance && balance.netPaise < 0 ? "is-debit" : balance && balance.netPaise > 0 ? "is-credit" : ""}`}>
                      {balance ? balance.netPaise > 0 ? `+${formatPaise(balance.netPaise)}` : balance.netPaise < 0 ? formatPaise(balance.netPaise) : "Even" : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
            <button type="button" className="member-footer-link" onClick={onAddParticipant}>Invite someone to the trip <ArrowRight size={14} /></button>
          </section>

          <section className="settle-nudge-card">
            <div className="nudge-icon"><Sparkles size={17} /></div>
            <span className="section-kicker">THE CLEVER BIT</span>
            <h3>Fewer payments.<br />More time outside.</h3>
            {transfers.length ? (
              <>
                <p>We’ve simplified everyone’s balances into {transfers.length} direct {transfers.length === 1 ? "payment" : "payments"}.</p>
                <button type="button" className="button button-dark nudge-button" onClick={onOpenSettlements}>See the plan <ArrowRight size={15} /></button>
              </>
            ) : expenses.length ? (
              <p>Everything is square. Enjoy the rest of the trip.</p>
            ) : (
              <p>Add a shared expense and we’ll find the cleanest way to settle.</p>
            )}
            <div className="nudge-star" aria-hidden="true">✦</div>
          </section>
        </aside>
      </div>

      <section className="dashboard-footer-note">
        <span><Clock3 size={14} /> Last updated {new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(new Date(trip.updatedAt))}</span>
        <span><Wallet size={14} /> Money is handled in integer paise.</span>
      </section>
    </div>
  );
}
