"use client";

import QRCode from "qrcode";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowRight, Check, ExternalLink, QrCode, X } from "lucide-react";
import { formatPaise } from "@/lib/calculations/money";
import { parseRupeesToPaise } from "@/lib/money-input";
import type { Participant, Transfer } from "@/types/trips";
import { Avatar } from "@/components/ui/Avatar";

function isValidUpiId(value: string | null): value is string {
  return value !== null && /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(value);
}

function rupeesWithPaise(value: number): string {
  return `${Math.floor(value / 100)}.${(value % 100).toString().padStart(2, "0")}`;
}

export function PaymentDialog({
  transfer,
  participants,
  onClose,
  onConfirm,
  busy,
}: {
  transfer: Transfer;
  participants: Participant[];
  onClose: () => void;
  onConfirm: (amountPaise: number) => void;
  busy: boolean;
}) {
  const payer = participants.find(({ id }) => id === transfer.fromParticipantId);
  const receiver = participants.find(({ id }) => id === transfer.toParticipantId);
  const [amount, setAmount] = useState(rupeesWithPaise(transfer.amountPaise));
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [qrResult, setQrResult] = useState<{ uri: string; dataUrl: string } | null>(null);
  const [qrError, setQrError] = useState("");
  const amountPaise = parseRupeesToPaise(amount);
  const maxAmount = transfer.amountPaise;
  const upiId = receiver && isValidUpiId(receiver.upiId) ? receiver.upiId : null;
  const upiUri = useMemo(() => {
    if (!upiId || !receiver || amountPaise === null || amountPaise < 1) return "";
    const query = new URLSearchParams({
      pa: upiId,
      pn: receiver.name,
      am: rupeesWithPaise(amountPaise),
      cu: "INR",
      tn: "TripSplit settlement",
    });
    return `upi://pay?${query.toString()}`;
  }, [amountPaise, receiver, upiId]);
  const qrDataUrl = qrResult?.uri === upiUri ? qrResult.dataUrl : "";

  useEffect(() => {
    let active = true;
    if (!upiUri) return () => { active = false; };
    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: { dark: "#1d2b37", light: "#ffffff" },
      errorCorrectionLevel: "M",
    })
      .then((dataUrl) => {
        if (active) {
          setQrResult({ uri: upiUri, dataUrl });
          setQrError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setQrError(error instanceof Error ? error.message : "The payment QR could not be generated.");
        }
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  function prepareConfirmation() {
    if (!amountPaise || amountPaise < 1) return setQrError("Enter a valid payment amount.");
    if (amountPaise > maxAmount) {
      return setQrError(`The remaining recommended amount is ${formatPaise(maxAmount)}.`);
    }
    setQrError("");
    setShowConfirmation(true);
  }

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        className="dialog-card payment-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="Close payment dialog">
          <X size={18} />
        </button>
        <div className="dialog-eyebrow"><ArrowDownLeft size={14} /> SETTLE UP</div>
        <h2 id="payment-title">Record a repayment</h2>
        <p className="dialog-subtitle">Log what was actually sent. Opening UPI never marks a payment as paid.</p>
        <div className="payment-route">
          <div className="payment-person"><Avatar name={payer?.name ?? "Friend"} /><span><small>FROM</small><strong>{payer?.name ?? "Friend"}</strong></span></div>
          <ArrowRight size={18} className="payment-route-arrow" aria-hidden="true" />
          <div className="payment-person"><Avatar name={receiver?.name ?? "Friend"} /><span><small>TO</small><strong>{receiver?.name ?? "Friend"}</strong></span></div>
        </div>
        <label className="field-label payment-amount">
          Amount sent
          <span className="currency-input">
            <span>₹</span>
            <input inputMode="decimal" value={amount} onChange={(event) => { setAmount(event.target.value); setShowConfirmation(false); setQrError(""); }} aria-label="Repayment amount in rupees" />
          </span>
          <span className="field-hint">Up to {formatPaise(maxAmount)} can be recorded from this suggested transfer.</span>
        </label>
        {upiId ? (
          <div className="upi-card">
            <div className="upi-card-copy">
              <span className="preview-label">PAYMENT HELPER</span>
              <strong>{receiver?.name} · {upiId}</strong>
              <span>Scan the QR or open your UPI app. Then return here to record the payment.</span>
            </div>
            {qrDataUrl ? <Image className="upi-qr" src={qrDataUrl} alt={`UPI payment QR for ${receiver?.name}`} width={94} height={94} unoptimized /> : <div className="qr-placeholder"><QrCode size={24} /></div>}
            <a className="button button-outline button-small upi-link" href={upiUri} target="_blank" rel="noreferrer" aria-label={`Open UPI payment for ${formatPaise(amountPaise ?? 0)}`}>
              <ExternalLink size={15} /> Open UPI app
            </a>
          </div>
        ) : (
          <p className="upi-note">Add a valid UPI ID to {receiver?.name ?? "the recipient"} to enable payment links and QR codes.</p>
        )}
        {qrError ? <p className="form-error" role="alert">{qrError}</p> : null}
        {showConfirmation ? (
          <div className="confirm-payment-note" role="status">
            <strong>Confirm the transfer</strong>
            <span>Only continue if {formatPaise(amountPaise ?? 0)} was actually sent. This action updates everyone’s outstanding balances.</span>
            <div>
              <button className="button button-quiet button-small" type="button" onClick={() => setShowConfirmation(false)}>Not yet</button>
              <button className="button button-primary button-small" type="button" onClick={() => amountPaise && onConfirm(amountPaise)} disabled={busy}>
                {busy ? "Recording…" : "Yes, record it"} <Check size={15} />
              </button>
            </div>
          </div>
        ) : null}
        <div className="dialog-actions">
          <button className="button button-quiet" type="button" onClick={onClose} disabled={busy}>Cancel</button>
          {!showConfirmation ? (
            <button className="button button-primary" type="button" onClick={prepareConfirmation}>
              Review repayment <ArrowRight size={16} />
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
