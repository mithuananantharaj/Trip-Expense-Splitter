"use client";

import { History, UserRound, Wallet } from "lucide-react";
import { titleCase } from "@/lib/text";
import type { AuditEntry } from "@/types/trips";
import { EmptyState } from "@/components/ui/EmptyState";

export function HistoryView({ history }: { history: AuditEntry[] }) {
  return (
    <div className="view-stack">
      <section className="page-intro-row"><div><span className="section-kicker">EVERY CHANGE, ACCOUNTED FOR</span><h1>Change history</h1><p>A clear trail of edits, additions and removals across the trip.</p></div></section>
      <section className="surface-card full-history-panel">
        <div className="history-panel-heading"><span className="history-heading-icon"><History size={18} /></span><span><strong>Trip activity</strong><small>Recent financial and trip changes</small></span><span className="history-count">{history.length}</span></div>
        {history.length ? (
          <div className="full-audit-list">
            {history.map((entry, index) => (
              <article className="full-audit-row" key={entry.id}>
                <span className="audit-timeline-line" aria-hidden="true">{index < history.length - 1 ? <i /> : null}<span>{entry.entityType === "participant" ? <UserRound size={14} /> : <Wallet size={14} />}</span></span>
                <div className="full-audit-copy">
                  <strong>{titleCase(entry.action)} {entry.entityType}</strong>
                  <p>{entry.details && "title" in entry.details && typeof entry.details.title === "string" ? entry.details.title : entry.entityId}</p>
                  <time dateTime={entry.createdAt}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.createdAt))}</time>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="A fresh page" description="As the group creates and updates trip records, important changes will be recorded here." illustration="receipt" />
        )}
      </section>
    </div>
  );
}
