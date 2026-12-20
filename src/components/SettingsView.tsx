"use client";

import { useState } from "react";
import { Copy, Moon, RotateCcw, ShieldCheck, Sun } from "lucide-react";
import { readTripAccessMap } from "@/lib/trip-access";
import type { ThemeMode } from "@/types/ui";
import type { Trip } from "@/types/trips";

export function SettingsView({
  trips,
  theme,
  databaseReady,
  onToggleTheme,
  onResetDemo,
}: {
  trips: Trip[];
  theme: ThemeMode;
  databaseReady: boolean;
  onToggleTheme: () => void;
  onResetDemo: () => void;
}) {
  const [accessKeys] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      return readTripAccessMap();
    } catch (error) {
      console.error("Could not read trip access keys:", error);
      return {};
    }
  });
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyKey(id: string) {
    const token = accessKeys[id];
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch (error) {
      console.error("Clipboard access failed:", error);
      window.prompt("Copy this private trip access key:", token);
    }
  }

  async function copyInviteLink(trip: Trip) {
    const token = accessKeys[trip.id];
    if (!token) return;
    const invite = new URL("/", window.location.origin);
    invite.searchParams.set("trip", trip.id);
    invite.hash = new URLSearchParams({ key: token }).toString();
    try {
      await navigator.clipboard.writeText(invite.toString());
      setCopiedId(`${trip.id}:invite`);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch (error) {
      console.error("Clipboard access failed:", error);
      window.prompt("Copy this private trip invite link:", invite.toString());
    }
  }

  return (
    <div className="view-stack">
      <section className="page-intro-row"><div><span className="section-kicker">MAKE IT FEEL LIKE YOURS</span><h1>Preferences</h1><p>A few small details for a more comfortable trip workspace.</p></div></section>
      <div className="settings-grid">
        <section className="surface-card settings-card">
          <div className="settings-card-icon"><Sun size={18} /></div>
          <span className="section-kicker">APPEARANCE</span>
          <h2>Light or dark, your call.</h2>
          <p>Keep the ledger comfortable at any hour. Your preference stays on this device.</p>
          <button className="button button-outline" type="button" onClick={onToggleTheme}>{theme === "light" ? <Moon size={16} /> : <Sun size={16} />}{theme === "light" ? "Switch to dark" : "Switch to light"}</button>
        </section>
        <section className="surface-card settings-card">
          <div className={`settings-status ${databaseReady ? "status-connected" : "status-disconnected"}`}><i />{databaseReady ? "DATABASE CONNECTED" : "DATABASE NEEDS SETUP"}</div>
          <span className="section-kicker">DATA & PRIVACY</span>
          <h2>Your receipts belong to the group.</h2>
          <p>Trip details, expenses and repayments live in MySQL. Only the private access keys are stored in this browser.</p>
          <div className="privacy-note"><ShieldCheck size={17} /><span>Financial records are never stored in browser storage.</span></div>
        </section>
      </div>
      <section className="surface-card access-key-panel">
        <div className="section-heading"><div><span className="section-kicker">PRIVATE TRIP ACCESS</span><h2>Keys for your trips</h2></div><ShieldCheck size={18} className="heading-soft-icon" /></div>
        <p>Each private trip uses a random access key instead of a password account. Keep it safe: anyone with the key can view and edit that trip.</p>
        {trips.filter((trip) => !trip.isDemo).length ? (
          <div className="access-key-list">
            {trips.filter((trip) => !trip.isDemo).map((trip) => (
              <div className="access-key-row" key={trip.id}>
                <span><strong>{trip.name}</strong><small>{trip.destination}</small></span>
                <code>{revealedId === trip.id ? accessKeys[trip.id] ?? "Key unavailable on this device" : "••••••••••••••••••••••••••"}</code>
                <button className="text-button small" type="button" onClick={() => setRevealedId(revealedId === trip.id ? null : trip.id)}>{revealedId === trip.id ? "Hide" : "Show"}</button>
                <button className="icon-button" type="button" onClick={() => void copyKey(trip.id)} disabled={!accessKeys[trip.id]} aria-label={`Copy access key for ${trip.name}`} title={copiedId === trip.id ? "Copied" : "Copy access key"}><Copy size={15} /></button>
                <button className="text-button small invite-copy-button" type="button" onClick={() => void copyInviteLink(trip)} disabled={!accessKeys[trip.id]}>Copy invite</button>
                {copiedId === trip.id || copiedId === `${trip.id}:invite` ? <span className="copy-success" role="status">Copied</span> : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="field-hint">Create a private trip to get its access key. Copy it to securely open that trip on another device.</p>
        )}
      </section>
      <section className="surface-card settings-demo-card">
        <div className="demo-reset-mark"><RotateCcw size={18} /></div>
        <div><span className="section-kicker">SAMPLE TRIP</span><h2>Bring the Arunachal example back</h2><p>Reset only the public demo trip to its original ₹2,410 sample. Your private trips and expense history are untouched.</p></div>
        <button className="button button-outline" type="button" onClick={onResetDemo} disabled={!databaseReady}><RotateCcw size={15} /> Reset demo</button>
      </section>
    </div>
  );
}
