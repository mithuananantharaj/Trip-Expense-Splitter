"use client";

import { CheckCircle2, Info, X } from "lucide-react";

export function Toast({
  message,
  tone,
  onDismiss,
}: {
  message: string;
  tone: "success" | "error" | "info";
  onDismiss: () => void;
}) {
  return (
    <div className={`toast toast-${tone}`} role={tone === "error" ? "alert" : "status"}>
      {tone === "success" ? (
        <CheckCircle2 size={18} />
      ) : (
        <Info size={18} />
      )}
      <span>{message}</span>
      <button className="icon-button toast-close" type="button" onClick={onDismiss} aria-label="Dismiss message">
        <X size={16} />
      </button>
    </div>
  );
}
