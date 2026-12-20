"use client";

import { useState, type FormEvent } from "react";
import { Check, Plus, Shield, Trash2, UserRoundPlus, X } from "lucide-react";
import type { Participant, Repayment, Trip } from "@/types/trips";
import { Avatar } from "@/components/ui/Avatar";

export function ParticipantManagerDialog({
  trip,
  repayments,
  busyId,
  onClose,
  onAdd,
  onUpdate,
  onRemove,
}: {
  trip: Trip;
  repayments: Repayment[];
  busyId: string | null;
  onClose: () => void;
  onAdd: (name: string, upiId: string) => Promise<void>;
  onUpdate: (participant: Participant, name: string, upiId: string) => void;
  onRemove: (participant: Participant) => void;
}) {
  const [name, setName] = useState("");
  const [upiId, setUpiId] = useState("");
  const [error, setError] = useState("");
  const expenses = trip.expenses ?? [];

  function hasFinancialHistory(participantId: string): boolean {
    return expenses.some(
      (expense) =>
        expense.paidById === participantId ||
        expense.shares.some((share) => share.participantId === participantId) ||
        expense.billItems.some((item) =>
          item.participants.some((assignment) => assignment.participantId === participantId),
        ),
    ) || repayments.some(
      (repayment) =>
        repayment.fromParticipantId === participantId ||
        repayment.toParticipantId === participantId,
    );
  }

  async function submitNew(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return setError("Enter a participant name.");
    setError("");
    try {
      await onAdd(name.trim(), upiId.trim());
      setName("");
      setUpiId("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The participant could not be added.");
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        className="dialog-card participant-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="participant-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="Close participant manager"><X size={18} /></button>
        <div className="dialog-eyebrow"><UserRoundPlus size={14} /> THE TRAVEL CREW</div>
        <h2 id="participant-dialog-title">Good company makes the trip</h2>
        <p className="dialog-subtitle">Add a traveller, keep UPI details handy, or update someone’s profile.</p>

        <form className="add-participant-row" onSubmit={submitNew}>
          <label className="sr-only" htmlFor="new-participant-name">New participant name</label>
          <input id="new-participant-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Friend’s name" maxLength={60} required />
          <label className="sr-only" htmlFor="new-participant-upi">Optional UPI ID</label>
          <input id="new-participant-upi" value={upiId} onChange={(event) => setUpiId(event.target.value)} placeholder="name@bank (optional)" maxLength={255} />
          <button className="button button-primary button-small" type="submit" disabled={busyId === "new"}><Plus size={15} /> Add</button>
        </form>
        {error ? <p className="form-error compact-error" role="alert">{error}</p> : null}

        <div className="participant-manage-list">
          {trip.participants.map((person) => {
            const locked = hasFinancialHistory(person.id);
            const lastParticipant = trip.participants.length <= 1;
            return (
              <ParticipantEditor
                key={person.id}
                participant={person}
                busy={busyId === person.id}
                onSave={(updatedName, updatedUpi) => onUpdate(person, updatedName, updatedUpi)}
                onRemove={() => onRemove(person)}
                removalBlocked={lastParticipant ? "A trip must keep at least one participant" : locked ? "Participant has financial history" : null}
              />
            );
          })}
        </div>
        <p className="participant-lock-note"><Shield size={14} /> A participant with expenses or repayments can’t be removed, and every trip must keep at least one participant.</p>
        <div className="dialog-actions"><button className="button button-quiet" type="button" onClick={onClose}>Done</button></div>
      </section>
    </div>
  );
}

function ParticipantEditor({
  participant,
  busy,
  removalBlocked,
  onSave,
  onRemove,
}: {
  participant: Participant;
  busy: boolean;
  removalBlocked: string | null;
  onSave: (name: string, upiId: string) => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(participant.name);
  const [upiId, setUpiId] = useState(participant.upiId ?? "");
  const changed = name.trim() !== participant.name || upiId.trim() !== (participant.upiId ?? "");
  return (
    <div className="participant-manage-row">
      <Avatar name={participant.name} />
      <label className="sr-only" htmlFor={`participant-name-${participant.id}`}>Name</label>
      <input id={`participant-name-${participant.id}`} value={name} onChange={(event) => setName(event.target.value)} maxLength={60} aria-label={`${participant.name} name`} />
      <label className="sr-only" htmlFor={`participant-upi-${participant.id}`}>UPI ID</label>
      <input id={`participant-upi-${participant.id}`} value={upiId} onChange={(event) => setUpiId(event.target.value)} placeholder="UPI ID" maxLength={255} aria-label={`${participant.name} UPI ID`} />
      {changed ? <button className="icon-button participant-save" type="button" onClick={() => onSave(name.trim(), upiId.trim())} disabled={busy} aria-label={`Save ${participant.name}`}><Check size={16} /></button> : null}
      <button className="icon-button participant-remove" type="button" onClick={onRemove} disabled={busy || removalBlocked !== null} aria-label={removalBlocked ? `${participant.name} cannot be removed: ${removalBlocked}` : `Remove ${participant.name}`}>
        <Trash2 size={15} />
      </button>
    </div>
  );
}
