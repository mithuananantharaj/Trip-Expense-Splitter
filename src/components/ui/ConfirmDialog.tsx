"use client";

import { AlertTriangle, X } from "lucide-react";

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Delete",
  onCancel,
  onConfirm,
  busy = false,
  destructive = true,
}: {
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
  destructive?: boolean;
}) {
  return (
    <div className="dialog-backdrop" onMouseDown={onCancel}>
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-description"
        className="dialog-card confirm-dialog"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          className="icon-button dialog-close"
          type="button"
          onClick={onCancel}
          aria-label="Close confirmation"
        >
          <X size={18} />
        </button>
        <div className={`confirm-symbol ${destructive ? "confirm-danger" : ""}`}>
          <AlertTriangle size={21} />
        </div>
        <h2 id="confirm-title">{title}</h2>
        <p id="confirm-description">{description}</p>
        <div className="dialog-actions">
          <button className="button button-quiet" type="button" onClick={onCancel} disabled={busy}>
            Keep it
          </button>
          <button
            className={`button ${destructive ? "button-danger" : "button-primary"}`}
            type="button"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
