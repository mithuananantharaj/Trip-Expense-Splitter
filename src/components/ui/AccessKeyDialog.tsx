"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, X } from "lucide-react";

export function AccessKeyDialog({
  tripName,
  token,
  onClose,
}: {
  tripName: string;
  token: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  async function copyKey() {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
    } catch (error) {
      console.error("Could not copy the trip access key:", error);
      window.prompt("Copy this private trip access key and keep it safe:", token);
    }
  }
  return (
    <div className="dialog-backdrop">
      <section className="dialog-card access-key-dialog" role="dialog" aria-modal="true" aria-labelledby="access-key-title">
        <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="Close access key"><X size={18} /></button>
        <div className="confirm-symbol"><KeyRound size={20} /></div>
        <span className="dialog-eyebrow">PRIVATE TRIP KEY</span>
        <h2 id="access-key-title">Keep the key to {tripName}.</h2>
        <p>This key is required to open and edit this trip on another device. Anyone with it has full access to the trip’s expenses and repayments.</p>
        <code className="one-time-access-key">{token}</code>
        <div className="dialog-actions">
          <button className="button button-quiet" type="button" onClick={onClose}>I’ve saved it</button>
          <button className="button button-primary" type="button" onClick={() => void copyKey()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copied" : "Copy key"}</button>
        </div>
      </section>
    </div>
  );
}
