"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownWideNarrow,
  ArrowUpDown,
  CalendarDays,
  ChevronDown,
  Filter,
  Search,
} from "lucide-react";
import { formatPaise } from "@/lib/calculations/money";
import { titleCase } from "@/lib/text";
import type { AuditEntry, Expense, ExpenseCategory, Participant } from "@/types/trips";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";

const categoryOptions: ExpenseCategory[] = [
  "Food",
  "Transport",
  "Accommodation",
  "Shopping",
  "Activities",
  "Other",
];

export function ExpensesView({
  expenses,
  participants,
  history,
  onEdit,
  onDelete,
  onAddExpense,
}: {
  expenses: Expense[];
  participants: Participant[];
  history: AuditEntry[];
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
  onAddExpense: () => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [payer, setPayer] = useState("");
  const [participant, setParticipant] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "amount-high" | "amount-low">("newest");

  const filteredExpenses = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return expenses
      .filter((expense) => {
        const inRange =
          (!fromDate || expense.expenseDate.slice(0, 10) >= fromDate) &&
          (!toDate || expense.expenseDate.slice(0, 10) <= toDate);
        const matchesSearch =
          !search ||
          [expense.title, expense.category, expense.paidBy.name, expense.notes ?? ""]
            .some((value) => value.toLocaleLowerCase().includes(search));
        const matchesParticipant =
          !participant || expense.shares.some((share) => share.participantId === participant);
        return (
          matchesSearch &&
          (!category || expense.category === category) &&
          (!payer || expense.paidById === payer) &&
          matchesParticipant &&
          inRange
        );
      })
      .sort((left, right) => {
        if (sort === "amount-high") return right.amountPaise - left.amountPaise;
        if (sort === "amount-low") return left.amountPaise - right.amountPaise;
        const dateOrder = left.expenseDate.localeCompare(right.expenseDate);
        return sort === "oldest" ? dateOrder : -dateOrder;
      });
  }, [category, expenses, fromDate, participant, payer, query, sort, toDate]);

  function clearFilters() {
    setQuery("");
    setCategory("");
    setPayer("");
    setParticipant("");
    setFromDate("");
    setToDate("");
    setSort("newest");
  }

  return (
    <div className="view-stack">
      <section className="page-intro-row">
        <div>
          <span className="section-kicker">EVERY RECEIPT, RIGHT WHERE YOU LEFT IT</span>
          <h1>Expense history</h1>
          <p>Search, filter and revisit the little details behind every balance.</p>
        </div>
        <button className="button button-primary" type="button" onClick={onAddExpense}>+ Add expense</button>
      </section>

      <section className="surface-card expense-history-panel">
        <div className="history-summary-row">
          <span><strong>{filteredExpenses.length}</strong> {filteredExpenses.length === 1 ? "expense" : "expenses"}</span>
          <button className="text-button small" type="button" onClick={clearFilters}><Filter size={14} /> Clear filters</button>
        </div>
        <div className="expense-filter-grid">
          <label className="search-field history-search">
            <Search size={16} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, note or payer" aria-label="Search expenses" />
          </label>
          <label className="select-filter">
            <span className="sr-only">Filter by category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{categoryOptions.map((option) => <option key={option}>{option}</option>)}</select>
          </label>
          <label className="select-filter">
            <span className="sr-only">Filter by payer</span>
            <select value={payer} onChange={(event) => setPayer(event.target.value)}><option value="">Anyone paid</option>{participants.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select>
          </label>
          <label className="select-filter">
            <span className="sr-only">Filter by participant</span>
            <select value={participant} onChange={(event) => setParticipant(event.target.value)}><option value="">Anyone shared</option>{participants.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select>
          </label>
          <label className="date-filter">
            <CalendarDays size={15} aria-hidden="true" />
            <span className="sr-only">From date</span>
            <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} aria-label="Expenses from date" />
          </label>
          <label className="date-filter">
            <CalendarDays size={15} aria-hidden="true" />
            <span className="sr-only">To date</span>
            <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} aria-label="Expenses to date" />
          </label>
          <label className="select-filter sort-filter">
            <ArrowUpDown size={15} aria-hidden="true" />
            <span className="sr-only">Sort expenses</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="amount-high">Highest amount</option>
              <option value="amount-low">Lowest amount</option>
            </select>
          </label>
        </div>

        {filteredExpenses.length ? (
          <div className="expense-history-list">
            {filteredExpenses.map((expense) => (
              <details className="expense-history-entry" key={expense.id}>
                <summary>
                  <span className={`expense-category-mark category-${expense.category.toLocaleLowerCase()}`}>{expense.category === "Food" ? "✳" : expense.category === "Transport" ? "↗" : "◌"}</span>
                  <span className="history-expense-main">
                    <strong>{expense.title}</strong>
                    <span>{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(expense.expenseDate))} · {expense.category} · Paid by {expense.paidBy.name}</span>
                  </span>
                  <span className="history-expense-total">{formatPaise(expense.amountPaise)}</span>
                  <ChevronDown className="history-chevron" size={17} aria-hidden="true" />
                </summary>
                <div className="expense-receipt-details">
                  <div className="receipt-detail-actions">
                    <span className="receipt-detail-label">SPLIT RECEIPT</span>
                    <div>
                      <button className="text-button small" type="button" onClick={() => onEdit(expense)}>Edit</button>
                      <button className="text-button small text-danger" type="button" onClick={() => onDelete(expense)}>Delete</button>
                    </div>
                  </div>
                  <div className="receipt-meta-grid">
                    <span><small>Paid by</small><strong>{expense.paidBy.name}</strong></span>
                    <span><small>Split type</small><strong>{expense.splitType === "EQUAL" ? "Equal split" : expense.splitType === "SELECTED" ? "Selected friends" : "Itemized bill"}</strong></span>
                    <span><small>Category</small><strong>{expense.category}</strong></span>
                    <span><small>Bill total</small><strong>{formatPaise(expense.amountPaise)}</strong></span>
                  </div>
                  {expense.billItems.length ? (
                    <div className="itemized-detail-list">
                      <h3>Itemized receipt</h3>
                      {expense.billItems.map((item) => (
                        <div className="itemized-detail-row" key={item.id}>
                          <span><strong>{item.name}</strong><small>{item.quantity} × {formatPaise(item.unitPricePaise)} · {item.gstBasisPoints / 100}% GST</small></span>
                          <span><small>Tax {formatPaise(item.gstPaise)}</small><strong>{formatPaise(item.totalPaise)}</strong></span>
                          <span className="itemized-detail-people">{item.participants.map(({ participant }) => participant.name).join(", ")}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="receipt-share-list">
                    <h3>Individual shares</h3>
                    {expense.shares.map((share) => (
                      <div className="receipt-share-row" key={share.id ?? share.participantId}>
                        <span><Avatar name={share.participant?.name ?? "Friend"} size="sm" />{share.participant?.name ?? "Friend"}</span>
                        <strong>{formatPaise(share.amountPaise)}</strong>
                      </div>
                    ))}
                  </div>
                  {expense.notes ? <p className="receipt-note-text">Note: {expense.notes}</p> : null}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <EmptyState
            title={expenses.length ? "No expenses found" : "The ledger is still blank"}
            description={expenses.length ? "Try broadening the filters or searching for another term." : "Your shared costs will appear here as soon as the first receipt is added."}
            actionLabel={expenses.length ? undefined : "Add an expense"}
            onAction={expenses.length ? undefined : onAddExpense}
            illustration={expenses.length ? "search" : "receipt"}
          />
        )}
      </section>

      <details className="surface-card audit-history-card">
        <summary><span><span className="section-kicker">A CLEAR PAPER TRAIL</span><strong>Change history</strong></span><ChevronDown size={18} /></summary>
        {history.length ? (
          <div className="audit-list">
            {history.map((entry) => (
              <div className="audit-row" key={entry.id}>
                <span className="audit-mark"><ArrowDownWideNarrow size={14} /></span>
                <span><strong>{titleCase(entry.action)} {entry.entityType}</strong><small>{new Date(entry.createdAt).toLocaleString("en-IN")}</small></span>
                <span className="audit-id">{entry.entityId.slice(-7)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="audit-empty">Changes to expenses and trip details will be listed here.</p>
        )}
      </details>
    </div>
  );
}
