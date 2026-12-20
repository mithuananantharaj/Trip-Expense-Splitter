"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CalendarDays, MapPin, X } from "lucide-react";
import { toDateInputValue } from "@/lib/money-input";
import type { Trip } from "@/types/trips";

export interface TripDraft {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  participants?: string[];
}

export function TripDialog({
  trip,
  busy,
  onClose,
  onSave,
}: {
  trip?: Trip | null;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: TripDraft) => void;
}) {
  const [name, setName] = useState(trip?.name ?? "");
  const [destination, setDestination] = useState(trip?.destination ?? "");
  const [startDate, setStartDate] = useState(toDateInputValue(trip?.startDate ?? null));
  const [endDate, setEndDate] = useState(toDateInputValue(trip?.endDate ?? null));
  const [participants, setParticipants] = useState("");
  const [formError, setFormError] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameInput.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const names = participants
      .split(/[,\n]/)
      .map((participant) => participant.trim())
      .filter(Boolean);
    if (!trip && names.length === 0) {
      setFormError("Add at least one participant to get the trip started.");
      return;
    }
    if (new Set(names.map((participant) => participant.toLocaleLowerCase())).size !== names.length) {
      setFormError("Each participant name should be unique.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setFormError("The return date must be on or after the start date.");
      return;
    }
    setFormError("");
    onSave({
      name: name.trim(),
      destination: destination.trim(),
      startDate,
      endDate,
      participants: trip ? undefined : names,
    });
  }

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        className="dialog-card trip-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trip-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="Close dialog">
          <X size={18} />
        </button>
        <div className="dialog-eyebrow"><MapPin size={14} /> TRIP DETAILS</div>
        <h2 id="trip-dialog-title">{trip ? "Shape the next chapter" : "Where to next?"}</h2>
        <p className="dialog-subtitle">
          {trip
            ? "Keep the details current. Your expense history stays right where it is."
            : "A good trip starts with everyone on the same page."}
        </p>
        <form onSubmit={submit} className="form-stack">
          <label className="field-label">
            Trip name
            <input
              ref={nameInput}
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="The long weekend"
            />
          </label>
          <label className="field-label">
            Destination
            <input
              required
              maxLength={100}
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              placeholder="Somewhere worth the drive"
            />
          </label>
          <div className="field-row">
            <label className="field-label">
              <span><CalendarDays size={14} /> Start date</span>
              <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </label>
            <label className="field-label">
              <span><CalendarDays size={14} /> End date</span>
              <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </label>
          </div>
          {!trip ? (
            <label className="field-label">
              Who’s coming?
              <textarea
                rows={3}
                value={participants}
                onChange={(event) => setParticipants(event.target.value)}
                placeholder={"Maya\nNikhil\nRiya"}
                aria-describedby="participant-help"
              />
              <span className="field-hint" id="participant-help">Separate names with a comma or a new line.</span>
            </label>
          ) : null}
          {formError ? <p className="form-error" role="alert">{formError}</p> : null}
          <div className="dialog-actions">
            <button className="button button-quiet" type="button" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? "Saving…" : trip ? "Save trip" : "Create trip"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
