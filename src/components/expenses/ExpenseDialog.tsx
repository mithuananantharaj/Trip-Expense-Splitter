"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  Plus,
  ReceiptText,
  Trash2,
  X,
} from "lucide-react";
import {
  allocateEqually,
  calculateItemizedBill,
  formatPaise,
  type ItemizedBillLine,
} from "@/lib/calculations/money";
import { parseGstPercentToBasisPoints, parseRupeesToPaise } from "@/lib/money-input";
import type { Expense, ExpenseCategory, Participant, SplitType, Trip } from "@/types/trips";

type DraftItem = {
  key: string;
  name: string;
  quantity: string;
  unitPrice: string;
  gst: string;
  participantIds: string[];
};

const categories: { label: ExpenseCategory; icon: string }[] = [
  { label: "Food", icon: "✳" },
  { label: "Transport", icon: "↗" },
  { label: "Accommodation", icon: "⌂" },
  { label: "Shopping", icon: "◌" },
  { label: "Activities", icon: "✦" },
  { label: "Other", icon: "···" },
];

function paiseInput(value: number): string {
  const absolute = Math.abs(value);
  return `${Math.floor(absolute / 100)}.${(absolute % 100).toString().padStart(2, "0")}`;
}

function createItem(participantIds: string[] = []): DraftItem {
  return {
    key: crypto.randomUUID(),
    name: "",
    quantity: "1",
    unitPrice: "",
    gst: "0",
    participantIds,
  };
}

function toDraftItems(expense: Expense | undefined, allIds: string[]): DraftItem[] {
  if (!expense?.billItems?.length) return [createItem(allIds)];
  return expense.billItems.map((item) => ({
    key: item.id,
    name: item.name,
    quantity: String(item.quantity),
    unitPrice: paiseInput(item.unitPricePaise),
    gst: String(item.gstBasisPoints / 100),
    participantIds: item.participants.map(({ participantId }) => participantId),
  }));
}

export interface ExpenseDraftPayload {
  title: string;
  amountPaise: number;
  category: ExpenseCategory;
  expenseDate: string;
  paidById: string;
  splitType: SplitType;
  participantIds?: string[];
  items?: {
    name: string;
    quantity: number;
    unitPricePaise: number;
    gstBasisPoints: number;
    participantIds: string[];
  }[];
  notes?: string;
}

export function ExpenseDialog({
  trip,
  expense,
  busy,
  onClose,
  onSave,
}: {
  trip: Trip;
  expense?: Expense;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: ExpenseDraftPayload) => void;
}) {
  const allIds = trip.participants.map(({ id }) => id);
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState(expense ? paiseInput(expense.amountPaise) : "");
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "Food");
  const [expenseDate, setExpenseDate] = useState(
    expense?.expenseDate.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
  );
  const [paidById, setPaidById] = useState(expense?.paidById ?? allIds[0] ?? "");
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [splitType, setSplitType] = useState<SplitType>(expense?.splitType ?? "EQUAL");
  const [participantIds, setParticipantIds] = useState(
    expense?.splitType === "SELECTED"
      ? expense.shares.map((share) => share.participantId)
      : allIds,
  );
  const [items, setItems] = useState<DraftItem[]>(() => toDraftItems(expense, allIds));
  const [formError, setFormError] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  const billPreview = (() => {
    if (splitType !== "ITEMIZED") return null;
    const billLines: ItemizedBillLine[] = [];
    for (const item of items) {
      const unitPricePaise = parseRupeesToPaise(item.unitPrice);
      const gstBasisPoints = parseGstPercentToBasisPoints(item.gst);
      const quantity = Number(item.quantity);
      if (!item.name.trim() || unitPricePaise === null || gstBasisPoints === null) {
        return { result: null, error: "Add an item name, valid price and GST rate." };
      }
      if (!Number.isSafeInteger(quantity) || quantity < 1) {
        return { result: null, error: "Item quantities must be positive whole numbers." };
      }
      if (item.participantIds.length === 0) {
        return { result: null, error: `Choose who shared ${item.name || "each item"}.` };
      }
      billLines.push({
        name: item.name,
        quantity,
        unitPricePaise,
        gstBasisPoints,
        participantIds: item.participantIds,
      });
    }
    try {
      return { result: calculateItemizedBill(billLines), error: "" };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "The itemized bill could not be calculated.",
      };
    }
  })();

  const totalPaise =
    splitType === "ITEMIZED"
      ? billPreview?.result?.totalPaise ?? null
      : parseRupeesToPaise(amount);
  const shares =
    splitType === "ITEMIZED"
      ? billPreview?.result?.shares ?? []
      : totalPaise !== null && (splitType === "EQUAL" || participantIds.length > 0)
        ? allocateEqually(
            totalPaise,
            splitType === "EQUAL" ? allIds : participantIds,
          )
        : [];
  function updateItem(key: string, patch: Partial<DraftItem>) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  function toggleParticipant(
    selected: string[],
    participantId: string,
    update: (next: string[]) => void,
  ) {
    update(
      selected.includes(participantId)
        ? selected.filter((id) => id !== participantId)
        : [...selected, participantId],
    );
  }

  function continueToSplit() {
    if (!title.trim()) return setFormError("Give this expense a short, clear name.");
    if (!paidById) return setFormError("Choose who paid for this expense.");
    if (!expenseDate) return setFormError("Choose an expense date.");
    if (splitType !== "ITEMIZED" && (!totalPaise || totalPaise < 1)) {
      return setFormError("Enter an amount greater than ₹0.00.");
    }
    setFormError("");
    setStep(2);
  }

  function continueToReview() {
    if (splitType === "SELECTED" && participantIds.length === 0) {
      setFormError("Choose at least one person to share this expense.");
      return;
    }
    if (splitType === "ITEMIZED" && (!billPreview?.result || billPreview.error)) {
      setFormError(billPreview?.error || "Finish the itemized bill before continuing.");
      return;
    }
    if (!totalPaise || totalPaise < 1) {
      setFormError("The total must be greater than ₹0.00.");
      return;
    }
    setFormError("");
    setStep(3);
  }

  function submit() {
    if (!totalPaise || totalPaise < 1) {
      setFormError("The total must be greater than ₹0.00.");
      return;
    }
    if (shares.reduce((sum, share) => sum + share.amountPaise, 0) !== totalPaise) {
      setFormError("The shares do not match the total. Review the split before saving.");
      return;
    }
    onSave({
      title: title.trim(),
      amountPaise: totalPaise,
      category,
      expenseDate,
      paidById,
      splitType,
      participantIds: splitType === "EQUAL" ? allIds : participantIds,
      items:
        splitType === "ITEMIZED"
          ? items.map((item) => ({
              name: item.name.trim(),
              quantity: Number(item.quantity),
              unitPricePaise: parseRupeesToPaise(item.unitPrice) ?? 0,
              gstBasisPoints: parseGstPercentToBasisPoints(item.gst) ?? 0,
              participantIds: item.participantIds,
            }))
          : undefined,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        className="dialog-card expense-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="Close expense form">
          <X size={18} />
        </button>
        <div className="dialog-eyebrow"><ReceiptText size={14} /> EXPENSE LEDGER</div>
        <div className="dialog-heading-row">
          <div>
            <h2 id="expense-dialog-title">{expense ? "Edit expense" : "Add an expense"}</h2>
            <p className="dialog-subtitle">A clear receipt now makes settling up later feel easy.</p>
          </div>
          <span className="step-count">0{step}<span> / 03</span></span>
        </div>
        <div className="step-track" aria-label={`Step ${step} of 3`}>
          {[1, 2, 3].map((number) => (
            <span key={number} className={number <= step ? "step-segment active" : "step-segment"} />
          ))}
        </div>

        {step === 1 ? (
          <div className="form-stack">
            <label className="field-label">
              What was it for?
              <input
                ref={titleRef}
                required
                maxLength={100}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Dinner in Bomdila"
              />
            </label>
            <div className="field-row">
              <label className="field-label">
                Total amount
                <span className="currency-input">
                  <span>₹</span>
                  <input
                    inputMode="decimal"
                    value={splitType === "ITEMIZED" ? (totalPaise === null ? "" : paiseInput(totalPaise)) : amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="0.00"
                    disabled={splitType === "ITEMIZED"}
                    aria-label="Total amount in rupees"
                  />
                </span>
                {splitType === "ITEMIZED" ? <span className="field-hint">Calculated from the receipt items.</span> : null}
              </label>
              <label className="field-label">
                Date
                <input type="date" value={expenseDate} onChange={(event) => setExpenseDate(event.target.value)} />
              </label>
            </div>
            <fieldset className="category-fieldset">
              <legend className="field-label">Category</legend>
              <div className="category-options">
                {categories.map((option) => (
                  <button
                    className={`category-option ${category === option.label ? "selected" : ""}`}
                    key={option.label}
                    type="button"
                    onClick={() => setCategory(option.label)}
                    aria-pressed={category === option.label}
                  >
                    <span aria-hidden="true">{option.icon}</span>
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="field-label">
              Paid by
              <select value={paidById} onChange={(event) => setPaidById(event.target.value)}>
                {trip.participants.map((person) => (
                  <option value={person.id} key={person.id}>{person.name}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Note <span className="optional-label">Optional</span>
              <textarea rows={2} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="A little context for later" />
            </label>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="form-stack split-step">
            <fieldset className="split-fieldset">
              <legend className="field-label">How should this be split?</legend>
              <div className="split-method-grid">
                {([
                  ["EQUAL", "Everyone", "Divide evenly across the whole group."],
                  ["SELECTED", "Pick people", "Only charge the friends who joined."],
                  ["ITEMIZED", "Itemized bill", "Split each dish and tax by diner."],
                ] as const).map(([method, label, description]) => (
                  <button
                    key={method}
                    className={`split-method ${splitType === method ? "selected" : ""}`}
                    type="button"
                    onClick={() => {
                      setSplitType(method);
                      setFormError("");
                    }}
                    aria-pressed={splitType === method}
                  >
                    <span className="split-method-mark">{splitType === method ? <Check size={15} /> : null}</span>
                    <span><strong>{label}</strong><small>{description}</small></span>
                  </button>
                ))}
              </div>
            </fieldset>

            {splitType === "SELECTED" ? (
              <fieldset className="participant-checks">
                <div className="selection-heading">
                  <legend className="field-label">Who shared it?</legend>
                  <button type="button" className="text-button small" onClick={() => setParticipantIds(participantIds.length === allIds.length ? [] : allIds)}>
                    {participantIds.length === allIds.length ? "Clear all" : "Select all"}
                  </button>
                </div>
                {trip.participants.map((person) => (
                  <ParticipantCheck
                    key={person.id}
                    person={person}
                    checked={participantIds.includes(person.id)}
                    onToggle={() => toggleParticipant(participantIds, person.id, setParticipantIds)}
                  />
                ))}
              </fieldset>
            ) : null}

            {splitType === "ITEMIZED" ? (
              <div className="receipt-builder">
                <div className="receipt-builder-head">
                  <div><strong>Restaurant receipt</strong><small>Tax is rounded half-up to the nearest paisa.</small></div>
                  <button className="button button-outline button-small" type="button" onClick={() => setItems((current) => [...current, createItem(allIds)])}>
                    <Plus size={15} /> Add item
                  </button>
                </div>
                {items.map((item, index) => (
                  <article className="receipt-item" key={item.key}>
                    <div className="receipt-item-heading">
                      <span className="receipt-item-number">0{index + 1}</span>
                      <input
                        aria-label={`Item ${index + 1} name`}
                        value={item.name}
                        onChange={(event) => updateItem(item.key, { name: event.target.value })}
                        placeholder="Dish or item"
                      />
                      <button
                        className="icon-button remove-item"
                        type="button"
                        onClick={() => setItems((current) => current.length > 1 ? current.filter((entry) => entry.key !== item.key) : current)}
                        aria-label={`Remove item ${index + 1}`}
                        disabled={items.length === 1}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="receipt-item-fields">
                      <label className="compact-field">Qty<input inputMode="numeric" value={item.quantity} onChange={(event) => updateItem(item.key, { quantity: event.target.value })} /></label>
                      <label className="compact-field">Price<input inputMode="decimal" value={item.unitPrice} onChange={(event) => updateItem(item.key, { unitPrice: event.target.value })} placeholder="0.00" /></label>
                      <label className="compact-field">GST %<input inputMode="decimal" value={item.gst} onChange={(event) => updateItem(item.key, { gst: event.target.value })} placeholder="0" /></label>
                    </div>
                    <div className="item-share-label">Shared by</div>
                    <div className="item-person-pills">
                      {trip.participants.map((person) => {
                        const selected = item.participantIds.includes(person.id);
                        return (
                          <button
                            key={person.id}
                            type="button"
                            className={`item-person-pill ${selected ? "selected" : ""}`}
                            onClick={() => toggleParticipant(item.participantIds, person.id, (next) => updateItem(item.key, { participantIds: next }))}
                            aria-pressed={selected}
                          >
                            {person.name}
                          </button>
                        );
                      })}
                    </div>
                  </article>
                ))}
                {billPreview?.error ? <p className="form-error compact-error">{billPreview.error}</p> : null}
                {billPreview?.result ? (
                  <div className="receipt-summary">
                    <div><span>Subtotal</span><strong>{formatPaise(billPreview.result.subtotalPaise)}</strong></div>
                    <div><span>GST total</span><strong>{formatPaise(billPreview.result.gstPaise)}</strong></div>
                    <div className="receipt-grand-total"><span>Grand total</span><strong>{formatPaise(billPreview.result.totalPaise)}</strong></div>
                  </div>
                ) : null}
              </div>
            ) : null}
            {splitType !== "ITEMIZED" && totalPaise !== null && totalPaise > 0 ? (
              <div className="inline-split-preview">
                <span className="preview-label">LIVE SPLIT</span>
                <div className="allocation-bar" role="img" aria-label={`Bill split across ${shares.length} people`}>
                  {shares.map((share, index) => (
                    <span
                      key={share.participantId}
                      className={`allocation-segment segment-${index % 6}`}
                      style={{ width: `${(share.amountPaise / totalPaise) * 100}%` }}
                    />
                  ))}
                </div>
                <p>{shares.length} people · {formatPaise(totalPaise)} total</p>
              </div>
            ) : null}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="form-stack review-step">
            <div className="review-receipt">
              <div className="review-receipt-top">
                <div><span className="preview-label">RECEIPT PREVIEW</span><h3>{title || "New expense"}</h3></div>
                <strong className="review-total">{totalPaise === null ? "—" : formatPaise(totalPaise)}</strong>
              </div>
              <p>{category} · Paid by {trip.participants.find((person) => person.id === paidById)?.name}</p>
              <div className="review-shares">
                {shares.map((share) => {
                  const person = trip.participants.find(({ id }) => id === share.participantId);
                  return (
                    <div className="review-share" key={share.participantId}>
                      <span>{person?.name ?? "Friend"}</span><strong>{formatPaise(share.amountPaise)}</strong>
                    </div>
                  );
                })}
              </div>
              {splitType === "ITEMIZED" && billPreview?.result ? (
                <div className="review-tax-line">
                  {billPreview.result.lines.length} items · {formatPaise(billPreview.result.gstPaise)} GST included
                </div>
              ) : null}
            </div>
            <div className="review-note">
              <CircleHelp size={16} />
              <span>Shares are stored in paise. Any leftover paisa goes to the first people in the selected order, so the total always adds up.</span>
            </div>
          </div>
        ) : null}

        {formError ? <p className="form-error" role="alert">{formError}</p> : null}
        <div className="dialog-actions expense-actions">
          {step > 1 ? (
            <button className="button button-quiet" type="button" onClick={() => { setFormError(""); setStep(step - 1); }} disabled={busy}>
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <button className="button button-quiet" type="button" onClick={onClose} disabled={busy}>
              Cancel
            </button>
          )}
          {step === 1 ? (
            <button className="button button-primary" type="button" onClick={continueToSplit}>
              Choose a split <ArrowRight size={16} />
            </button>
          ) : step === 2 ? (
            <button className="button button-primary" type="button" onClick={continueToReview}>
              Review expense <ArrowRight size={16} />
            </button>
          ) : (
            <button className="button button-primary" type="button" onClick={submit} disabled={busy}>
              {busy ? "Saving…" : expense ? "Save changes" : "Add to trip"} <Check size={16} />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function ParticipantCheck({
  person,
  checked,
  onToggle,
}: {
  person: Participant;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="participant-check">
      <span className={`custom-checkbox ${checked ? "checked" : ""}`} aria-hidden="true">
        {checked ? <Check size={13} /> : null}
      </span>
      <span>{person.name}</span>
      <input type="checkbox" checked={checked} onChange={onToggle} />
    </label>
  );
}
