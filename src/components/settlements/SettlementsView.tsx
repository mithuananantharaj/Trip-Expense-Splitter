"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { ArrowDownLeft, ArrowRight, Check, CircleCheck, Info, Sparkles } from "lucide-react";
import { formatPaise } from "@/lib/calculations/money";
import type { Participant, SettlementData, Transfer } from "@/types/trips";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";

export function SettlementsView({
  data,
  participants,
  busyTransferId,
  onRecordPayment,
}: {
  data: SettlementData | null;
  participants: Participant[];
  busyTransferId: string | null;
  onRecordPayment: (transfer: Transfer) => void;
}) {
  const [selectedParticipant, setSelectedParticipant] = useState<string | null>(null);
  const transfers = data?.transfers ?? [];
  const repayments = data?.repayments ?? [];
  const totalOutstanding = data?.outstandingPaise ?? 0;
  const initialDebtPaise = data?.initialDebtPaise ?? 0;
  const repaidPaise = repayments.reduce((sum, repayment) => sum + repayment.amountPaise, 0);
  const progress = initialDebtPaise === 0 ? 100 : Math.min(100, Math.round((repaidPaise / initialDebtPaise) * 100));
  const settledCount = repayments.length;

  function isHighlighted(transfer: Transfer): boolean {
    return !selectedParticipant || transfer.fromParticipantId === selectedParticipant || transfer.toParticipantId === selectedParticipant;
  }

  return (
    <div className="view-stack">
      <section className="page-intro-row settlement-page-intro">
        <div><span className="section-kicker">LESS SETTLING. MORE STORYTELLING.</span><h1>Settle up</h1><p>The cleanest route from “I owe you” to “all square”.</p></div>
        <div className="settlement-progress-chip"><span className="progress-mini-ring" style={{ "--progress": `${progress}%` } as CSSProperties}><span>{progress}%</span></span><span><small>TRIP SETTLED</small><strong>{progress === 100 ? "All square" : "In progress"}</strong></span></div>
      </section>

      <section className="settlement-metric-row">
        <article className="surface-card settlement-metric"><span className="settlement-metric-icon icon-sand"><ArrowDownLeft size={17} /></span><span className="metric-label">STILL OUTSTANDING</span><strong>{formatPaise(totalOutstanding)}</strong><small>Across the whole group</small></article>
        <article className="surface-card settlement-metric"><span className="settlement-metric-icon icon-lilac"><Sparkles size={17} /></span><span className="metric-label">SUGGESTED PAYMENTS</span><strong>{transfers.length}</strong><small>{data?.plan.optimal === false ? "Efficient plan · large group" : "Minimum transfers for this group"}</small></article>
        <article className="surface-card settlement-metric"><span className="settlement-metric-icon icon-mint"><CircleCheck size={17} /></span><span className="metric-label">PAYMENTS RECORDED</span><strong>{settledCount}</strong><small>{formatPaise(repaidPaise)} recorded as paid</small></article>
      </section>

      <div className="settlement-layout">
        <section className="surface-card settlement-plan-card">
          <div className="section-heading">
            <div><span className="section-kicker">SMART SETTLEMENT MAP</span><h2>Who pays whom</h2></div>
            {selectedParticipant ? <button className="text-button small" type="button" onClick={() => setSelectedParticipant(null)}>Show everyone</button> : null}
          </div>
          <p className="map-helper">Select a traveller to highlight their connections. The list below remains available to screen readers and on mobile.</p>
          {transfers.length ? (
            <>
              <div className="settlement-map" aria-label="Visual settlement flow">
                <div className="map-participants">
                  {participants.map((person) => {
                    const involved = transfers.some((transfer) => transfer.fromParticipantId === person.id || transfer.toParticipantId === person.id);
                    return (
                      <button
                        key={person.id}
                        type="button"
                        className={`map-person ${selectedParticipant === person.id ? "is-selected" : ""} ${!involved ? "is-quiet" : ""}`}
                        onClick={() => setSelectedParticipant(selectedParticipant === person.id ? null : person.id)}
                        aria-pressed={selectedParticipant === person.id}
                      >
                        <Avatar name={person.name} size="md" /><span>{person.name}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="map-transfer-list">
                  {transfers.map((transfer, index) => {
                    const from = participants.find(({ id }) => id === transfer.fromParticipantId);
                    const to = participants.find(({ id }) => id === transfer.toParticipantId);
                    const active = isHighlighted(transfer);
                    return (
                      <div className={`map-transfer ${active ? "is-highlighted" : "is-dimmed"}`} key={`${transfer.fromParticipantId}-${transfer.toParticipantId}-${index}`}>
                        <span className="map-transfer-from">{from?.name ?? "Friend"}</span>
                        <span className="map-flow-line"><i /><strong>{formatPaise(transfer.amountPaise)}</strong><i /></span>
                        <span className="map-transfer-to">{to?.name ?? "Friend"}</span>
                      </div>
                    );
                  })}
                </div>
                <span className="map-footnote">Payments flow directly from the person who owes to the person who is owed.</span>
              </div>

              <div className="transfer-list" aria-label="Recommended payments">
                {transfers.map((transfer, index) => {
                  const from = participants.find(({ id }) => id === transfer.fromParticipantId);
                  const to = participants.find(({ id }) => id === transfer.toParticipantId);
                  const key = `${transfer.fromParticipantId}:${transfer.toParticipantId}`;
                  return (
                    <article className={`transfer-card ${isHighlighted(transfer) ? "" : "is-dimmed"}`} key={`${key}-${index}`}>
                      <div className="transfer-person">
                        <Avatar name={from?.name ?? "Friend"} /><span><small>FROM</small><strong>{from?.name ?? "Friend"}</strong></span>
                      </div>
                      <div className="transfer-middle">
                        <span className="transfer-arrow"><ArrowRight size={17} /></span>
                        <strong>{formatPaise(transfer.amountPaise)}</strong>
                      </div>
                      <div className="transfer-person transfer-recipient">
                        <Avatar name={to?.name ?? "Friend"} /><span><small>TO</small><strong>{to?.name ?? "Friend"}</strong></span>
                      </div>
                      <button className="button button-outline button-small transfer-action" type="button" onClick={() => onRecordPayment(transfer)} disabled={busyTransferId === key}>
                        {busyTransferId === key ? "Saving…" : "Record payment"}
                      </button>
                    </article>
                  );
                })}
              </div>
              {data?.plan.optimal === false ? (
                <p className="algorithm-note"><Info size={15} /> This large-group plan is deterministic and efficient, but not guaranteed to use the absolute fewest transfers.</p>
              ) : (
                <p className="algorithm-note"><Sparkles size={15} /> Exact minimum-transfer optimization used for this group size.</p>
              )}
            </>
          ) : (
            <EmptyState title={totalOutstanding === 0 && data?.balances.length ? "Everyone is square" : "No transfers to recommend"} description={totalOutstanding === 0 ? "There are no outstanding balances to settle right now." : "Once expenses are logged, the shortest payment route will appear here."} illustration="compass" />
          )}
        </section>

        <aside className="surface-card settlement-side-card">
          <div className="section-heading"><div><span className="section-kicker">PAYMENT HISTORY</span><h2>What’s been paid</h2></div></div>
          {repayments.length ? (
            <div className="payment-history-list">
              {repayments.map((repayment) => {
                const from = participants.find(({ id }) => id === repayment.fromParticipantId);
                const to = participants.find(({ id }) => id === repayment.toParticipantId);
                return (
                  <article className="payment-history-row" key={repayment.id}>
                    <span className="history-check"><Check size={14} /></span>
                    <span className="history-transfer-copy"><strong>{from?.name} paid {to?.name}</strong><small>{new Date(repayment.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small></span>
                    <strong>{formatPaise(repayment.amountPaise)}</strong>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="payment-history-empty">
              <div className="history-empty-art"><ArrowRight size={17} /></div>
              <strong>Nothing paid back yet</strong>
              <p>When someone sends money, record the exact amount here. Partial repayments are welcome.</p>
            </div>
          )}
          <div className="settlement-side-progress">
            <div className="progress-copy"><span>Overall progress</span><strong>{progress}%</strong></div>
            <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
            <small>{formatPaise(repaidPaise)} of {formatPaise(initialDebtPaise)} recorded</small>
          </div>
        </aside>
      </div>
    </div>
  );
}
