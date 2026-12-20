"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Command,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
} from "lucide-react";
import { AnalyticsView } from "@/components/analytics/AnalyticsView";
import { OverviewView } from "@/components/dashboard/OverviewView";
import { ExpenseDialog, type ExpenseDraftPayload } from "@/components/expenses/ExpenseDialog";
import { ExpensesView } from "@/components/expenses/ExpensesView";
import { HistoryView } from "@/components/HistoryView";
import { Navigation } from "@/components/Navigation";
import { PaymentDialog } from "@/components/settlements/PaymentDialog";
import { SettlementsView } from "@/components/settlements/SettlementsView";
import { ParticipantManagerDialog } from "@/components/trips/ParticipantManagerDialog";
import { TripDialog, type TripDraft } from "@/components/trips/TripDialog";
import { TripsView } from "@/components/trips/TripsView";
import { SettingsView } from "@/components/SettingsView";
import { Brand } from "@/components/Brand";
import { CommandPalette, type AppSection } from "@/components/ui/CommandPalette";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AccessKeyDialog } from "@/components/ui/AccessKeyDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Toast } from "@/components/ui/Toast";
import { readApiResponse, removeTripAccess, saveTripAccess, tripFetch } from "@/lib/trip-access";
import type {
  AnalyticsData,
  AuditEntry,
  Balance,
  Expense,
  Participant,
  SettlementData,
  Transfer,
  Trip,
} from "@/types/trips";
import type { ThemeMode } from "@/types/ui";

type Notice = { message: string; tone: "success" | "error" | "info" };
type Confirmation = {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<void>;
};
type ExpenseModal = { mode: "new" } | { mode: "edit"; expense: Expense };

const sectionTitles: Record<AppSection, string> = {
  overview: "Overview",
  trips: "My trips",
  expenses: "Expenses",
  settlements: "Settle up",
  analytics: "Trip insights",
  history: "Change history",
  settings: "Preferences",
};

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function AppLoading() {
  return (
    <div className="loading-view" role="status" aria-label="Loading trip details">
      <span className="loading-shimmer loading-title" />
      <span className="loading-shimmer loading-hero" />
      <span className="loading-shimmer loading-row" />
      <span className="loading-shimmer loading-row short" />
    </div>
  );
}

export function TripSplitApp() {
  const [section, setSection] = useState<AppSection>("overview");
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [settlementData, setSettlementData] = useState<SettlementData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [history, setHistory] = useState<AuditEntry[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingTrip, setLoadingTrip] = useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [participantBusyId, setParticipantBusyId] = useState<string | null>(null);
  const [busyTransferId, setBusyTransferId] = useState<string | null>(null);
  const [tripDialog, setTripDialog] = useState<Trip | "new" | null>(null);
  const [expenseModal, setExpenseModal] = useState<ExpenseModal | null>(null);
  const [participantDialogOpen, setParticipantDialogOpen] = useState(false);
  const [paymentTransfer, setPaymentTransfer] = useState<Transfer | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [confirmationBusy, setConfirmationBusy] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === "undefined") return "light";
    const savedTheme = window.localStorage.getItem("tripsplit-theme");
    return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "light";
  });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [noticeSequence, setNoticeSequence] = useState(0);
  const [accessKeyRecovery, setAccessKeyRecovery] = useState<{ tripName: string; token: string } | null>(null);
  const firstTripRequested = useRef(true);

  const notify = useCallback((message: string, tone: Notice["tone"] = "success") => {
    setNotice({ message, tone });
    setNoticeSequence((sequence) => sequence + 1);
  }, []);

  const loadTrips = useCallback(async () => {
    setLoadingList(true);
    try {
      const response = await tripFetch("/api/trips");
      const result = await readApiResponse<{ trips: Trip[] }>(response);
      setTrips(result.trips);
      setDatabaseError(null);
      setActiveTripId((current) => {
        const queryTrip = firstTripRequested.current
          ? new URLSearchParams(window.location.search).get("trip")
          : null;
        firstTripRequested.current = false;
        if (current && result.trips.some((entry) => entry.id === current)) return current;
        if (queryTrip && result.trips.some((entry) => entry.id === queryTrip)) return queryTrip;
        return result.trips[0]?.id ?? null;
      });
      return result.trips;
    } catch (error) {
      setTrips([]);
      setDatabaseError(messageFrom(error));
      return [];
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadTrip = useCallback(
    async (tripId: string) => {
      setLoadingTrip(true);
      try {
        const [tripResponse, balanceResponse, settlementResponse, analyticsResponse, historyResponse] =
          await Promise.all([
            tripFetch(`/api/trips/${tripId}`, {}, tripId),
            tripFetch(`/api/trips/${tripId}/balances`, {}, tripId),
            tripFetch(`/api/trips/${tripId}/settlements`, {}, tripId),
            tripFetch(`/api/trips/${tripId}/analytics`, {}, tripId),
            tripFetch(`/api/trips/${tripId}/history`, {}, tripId),
          ]);
        const [tripResult, balanceResult, settlementResult, analyticsResult, historyResult] =
          await Promise.all([
            readApiResponse<{ trip: Trip }>(tripResponse),
            readApiResponse<{ balances: Balance[] }>(balanceResponse),
            readApiResponse<SettlementData>(settlementResponse),
            readApiResponse<AnalyticsData>(analyticsResponse),
            readApiResponse<{ history: AuditEntry[] }>(historyResponse),
          ]);
        const detail = tripResult.trip;
        detail.totalSpendPaise =
          detail.expenses?.reduce((sum, expense) => sum + expense.amountPaise, 0) ?? 0;
        setTrip(detail);
        setBalances(balanceResult.balances);
        setSettlementData(settlementResult);
        setAnalytics(analyticsResult);
        setHistory(historyResult.history);
        setDatabaseError(null);
      } catch (error) {
        setDatabaseError(messageFrom(error));
        setTrip(null);
        setBalances([]);
        setSettlementData(null);
        setAnalytics(null);
        setHistory([]);
      } finally {
        setLoadingTrip(false);
      }
    },
    [],
  );

  useEffect(() => {
    const location = new URL(window.location.href);
    if (location.searchParams.get("new") === "trip") {
      location.searchParams.delete("new");
      window.history.replaceState(null, "", `${location.pathname}${location.search}${location.hash}`);
      void Promise.resolve().then(() => setTripDialog("new"));
    }
    const tripIdFromInvite = location.searchParams.get("trip");
    const inviteKey = new URLSearchParams(location.hash.slice(1)).get("key");
    if (tripIdFromInvite && inviteKey) {
      try {
        saveTripAccess(tripIdFromInvite, inviteKey);
        window.history.replaceState(null, "", `${location.pathname}${location.search}`);
      } catch (error) {
        console.error("Could not import trip access key:", error);
        void Promise.resolve().then(() =>
          notify("This browser could not save the private trip key. Check storage permissions.", "error"),
        );
      }
    }
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadTrips();
    });
    return () => {
      active = false;
    };
  }, [loadTrips, notify]);

  useEffect(() => {
    if (!activeTripId) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadTrip(activeTripId);
    });
    return () => {
      active = false;
    };
  }, [activeTripId, loadTrip]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("tripsplit-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notice, noticeSequence]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  async function refreshTrip(tripId: string) {
    await Promise.all([loadTrips(), loadTrip(tripId)]);
  }

  async function saveTrip(draft: TripDraft) {
    setBusy(true);
    try {
      if (tripDialog === "new") {
        const response = await tripFetch("/api/trips", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
        const result = await readApiResponse<{ trip: Trip; accessToken: string }>(response);
        try {
          saveTripAccess(result.trip.id, result.accessToken);
        } catch (storageError) {
          setAccessKeyRecovery({ tripName: result.trip.name, token: result.accessToken });
          console.error("Could not save trip access key:", storageError);
        }
        setActiveTripId(result.trip.id);
        setTripDialog(null);
        setSection("overview");
        await refreshTrip(result.trip.id);
        notify("Your trip is ready. Bring the crew along.");
      } else if (tripDialog) {
        const response = await tripFetch(
          `/api/trips/${tripDialog.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: draft.name,
              destination: draft.destination,
              startDate: draft.startDate,
              endDate: draft.endDate,
            }),
          },
          tripDialog.id,
        );
        await readApiResponse(response);
        setTripDialog(null);
        await refreshTrip(tripDialog.id);
        notify("Trip details updated.");
      }
    } catch (error) {
      notify(messageFrom(error), "error");
    } finally {
      setBusy(false);
    }
  }

  async function saveExpense(draft: ExpenseDraftPayload) {
    if (!activeTripId) return notify("Choose or create a trip first.", "error");
    setBusy(true);
    try {
      const isEditing = expenseModal?.mode === "edit";
      const url = isEditing
        ? `/api/expenses/${expenseModal.expense.id}`
        : `/api/trips/${activeTripId}/expenses`;
      const response = await tripFetch(
        url,
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        },
        activeTripId,
      );
      await readApiResponse(response);
      setExpenseModal(null);
      await refreshTrip(activeTripId);
      notify(isEditing ? "Expense updated. Balances have been recalculated." : "Expense added to the trip.");
    } catch (error) {
      notify(messageFrom(error), "error");
    } finally {
      setBusy(false);
    }
  }

  function requestDeleteExpense(expense: Expense) {
    setConfirmation({
      title: "Remove this expense?",
      description: `${expense.title} will be removed from the ledger. Shares, balances and suggested transfers will be recalculated. The change remains in the trip history.`,
      confirmLabel: "Delete expense",
      action: async () => {
        if (!activeTripId) return;
        const response = await tripFetch(`/api/expenses/${expense.id}`, { method: "DELETE" }, activeTripId);
        await readApiResponse(response);
        await refreshTrip(activeTripId);
        notify("Expense removed and balances recalculated.");
      },
    });
  }

  function requestDeleteTrip(target: Trip) {
    setConfirmation({
      title: `Delete ${target.name}?`,
      description: "This permanently removes the trip, its expenses, participants and repayment history. This cannot be undone.",
      confirmLabel: "Delete trip",
      action: async () => {
        const response = await tripFetch(`/api/trips/${target.id}`, { method: "DELETE" }, target.id);
        await readApiResponse(response);
        removeTripAccess(target.id);
        setTrip(null);
        setActiveTripId(null);
        await loadTrips();
        notify("Trip deleted.");
      },
    });
  }

  function requestRemoveParticipant(person: Participant) {
    setConfirmation({
      title: `Remove ${person.name}?`,
      description: "A participant can only be removed if they have no linked expenses, shares or repayments.",
      confirmLabel: "Remove participant",
      action: async () => {
        const response = await tripFetch(`/api/participants/${person.id}`, { method: "DELETE" }, person.tripId);
        await readApiResponse(response);
        if (activeTripId) await refreshTrip(activeTripId);
        notify(`${person.name} removed from the trip.`);
      },
    });
  }

  async function addParticipant(name: string, upiId: string): Promise<void> {
    if (!activeTripId) throw new Error("Choose a trip first.");
    setParticipantBusyId("new");
    try {
      const response = await tripFetch(
        `/api/trips/${activeTripId}/participants`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, upiId }),
        },
        activeTripId,
      );
      await readApiResponse(response);
      await refreshTrip(activeTripId);
      notify(`${name} joined the trip.`);
    } catch (error) {
      notify(messageFrom(error), "error");
      throw error;
    } finally {
      setParticipantBusyId(null);
    }
  }

  async function updateParticipant(person: Participant, name: string, upiId: string) {
    if (!activeTripId) return;
    setParticipantBusyId(person.id);
    try {
      const response = await tripFetch(
        `/api/participants/${person.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, upiId }),
        },
        activeTripId,
      );
      await readApiResponse(response);
      await refreshTrip(activeTripId);
      notify("Participant details updated.");
    } catch (error) {
      notify(messageFrom(error), "error");
    } finally {
      setParticipantBusyId(null);
    }
  }

  async function recordPayment(amountPaise: number) {
    if (!activeTripId || !paymentTransfer) return;
    setBusyTransferId(`${paymentTransfer.fromParticipantId}:${paymentTransfer.toParticipantId}`);
    try {
      const response = await tripFetch(
        `/api/trips/${activeTripId}/settlements`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fromParticipantId: paymentTransfer.fromParticipantId,
            toParticipantId: paymentTransfer.toParticipantId,
            amountPaise,
            idempotencyKey: crypto.randomUUID(),
          }),
        },
        activeTripId,
      );
      await readApiResponse(response);
      setPaymentTransfer(null);
      await refreshTrip(activeTripId);
      notify("Repayment recorded. Outstanding balances are updated.");
    } catch (error) {
      notify(messageFrom(error), "error");
    } finally {
      setBusyTransferId(null);
    }
  }

  function requestDemoReset() {
    setConfirmation({
      title: "Restore the Arunachal sample?",
      description: "Only the public Arunachal demo trip will be reset to the original ₹2,410 example. Your private trips and their histories will not be changed.",
      confirmLabel: "Reset demo",
      action: async () => {
        const response = await tripFetch("/api/demo/reset", { method: "POST" });
        const result = await readApiResponse<{ trip: Trip }>(response);
        await loadTrips();
        setActiveTripId(result.trip.id);
        setSection("overview");
        await loadTrip(result.trip.id);
        notify("The Arunachal demo is back to its original numbers.");
      },
    });
  }

  async function executeConfirmation() {
    if (!confirmation) return;
    setConfirmationBusy(true);
    try {
      await confirmation.action();
      setConfirmation(null);
    } catch (error) {
      notify(messageFrom(error), "error");
    } finally {
      setConfirmationBusy(false);
    }
  }

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
  }

  function chooseSection(nextSection: AppSection) {
    setSection(nextSection);
    setMobileNavOpen(false);
  }

  function openExpenseDialog() {
    if (!trip) {
      notify("Create or select a trip before adding an expense.", "info");
      return;
    }
    setExpenseModal({ mode: "new" });
  }

  const activeTrip = trip?.id === activeTripId ? trip : null;
  const expenses = activeTrip?.expenses ?? [];
  const transfers = settlementData?.transfers ?? [];
  const visibleTitle = sectionTitles[section];

  return (
    <div className={`app-frame ${theme === "dark" ? "theme-dark" : ""}`}>
      <Navigation
        section={section}
        onSection={chooseSection}
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <div className={`workspace ${collapsed ? "workspace-wide" : ""}`}>
        <header className="workspace-topbar">
          <div className="topbar-leading">
            <button className="icon-button mobile-menu-button" type="button" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={19} /></button>
            <div className="breadcrumb"><span>TripSplit</span><ArrowRight size={13} /><strong>{activeTrip?.name ?? visibleTitle}</strong></div>
          </div>
          <div className="topbar-actions">
            {trips.length ? (
              <label className="trip-switcher">
                <span className="sr-only">Choose current trip</span>
                <select value={activeTripId ?? ""} onChange={(event) => setActiveTripId(event.target.value || null)}>
                  {trips.map((entry) => <option value={entry.id} key={entry.id}>{entry.name}{entry.isDemo ? " · Demo" : ""}</option>)}
                </select>
              </label>
            ) : null}
            <button className="topbar-search" type="button" onClick={() => setCommandOpen(true)} aria-label="Search trips and actions">
              <Search size={16} /><span>Search</span><kbd><Command size={11} /> K</kbd>
            </button>
            <button className="icon-button topbar-theme" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}>
              {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <button className="button button-primary topbar-add" type="button" onClick={openExpenseDialog} aria-label="New expense"><Plus size={16} /><span>New expense</span></button>
          </div>
        </header>

        <main className="workspace-content">
          {databaseError ? (
            <section className="database-notice" role="alert">
              <span className="database-notice-mark">!</span>
              <div>
                <strong>Connect your trip ledger</strong>
                <p>{databaseError}</p>
                <div className="database-setup-steps">
                  <span>1. Start your local MySQL server and create a <code>tripsplit</code> database.</span>
                  <span>2. Copy <code>.env.example</code> to <code>.env</code> and set <code>DATABASE_URL</code>.</span>
                  <span>3. Run <code>npm run db:migrate</code> and <code>npm run db:seed</code>, then retry.</span>
                </div>
              </div>
              <button className="button button-outline button-small" type="button" onClick={() => void loadTrips()}>Retry connection</button>
            </section>
          ) : null}

          {section === "overview" ? (
            activeTrip ? (
              loadingTrip ? <AppLoading /> : (
                <OverviewView
                  trip={activeTrip}
                  balances={balances}
                  transfers={transfers}
                  analytics={analytics}
                  onAddExpense={openExpenseDialog}
                  onEditTrip={() => setTripDialog(activeTrip)}
                  onAddParticipant={() => setParticipantDialogOpen(true)}
                  onOpenSettlements={() => chooseSection("settlements")}
                  onOpenExpenses={() => chooseSection("expenses")}
                  onEditExpense={(expense) => setExpenseModal({ mode: "edit", expense })}
                  onDeleteExpense={requestDeleteExpense}
                />
              )
            ) : databaseError ? (
              <ConnectDatabasePanel onRetry={() => void loadTrips()} />
            ) : loadingList ? <AppLoading /> : (
              <EmptyWorkspace onCreate={() => setTripDialog("new")} onDemo={requestDemoReset} hasTrips={trips.length > 0} />
            )
          ) : null}

          {section === "trips" ? (
            <TripsView
              trips={trips}
              activeTripId={activeTripId}
              onSelect={(tripId) => { setActiveTripId(tripId); chooseSection("overview"); }}
              onCreate={() => setTripDialog("new")}
              onEdit={(target) => setTripDialog(target)}
              onDelete={requestDeleteTrip}
            />
          ) : null}
          {section === "expenses" && activeTrip ? (
            loadingTrip ? <AppLoading /> : <ExpensesView expenses={expenses} participants={activeTrip.participants} history={history} onEdit={(expense) => setExpenseModal({ mode: "edit", expense })} onDelete={requestDeleteExpense} onAddExpense={openExpenseDialog} />
          ) : null}
          {section === "settlements" && activeTrip ? (
            loadingTrip ? <AppLoading /> : <SettlementsView data={settlementData} participants={activeTrip.participants} busyTransferId={busyTransferId} onRecordPayment={setPaymentTransfer} />
          ) : null}
          {section === "analytics" && activeTrip ? (
            loadingTrip ? <AppLoading /> : <AnalyticsView trip={activeTrip} analytics={analytics} />
          ) : null}
          {section === "history" ? (
            activeTrip && !loadingTrip ? <HistoryView history={history} /> : activeTrip ? <AppLoading /> : <EmptyState title="Pick a trip first" description="Every trip has its own change history. Choose one from the trip selector above." illustration="receipt" />
          ) : null}
          {section === "settings" ? (
            <SettingsView trips={trips} theme={theme} databaseReady={!databaseError} onToggleTheme={toggleTheme} onResetDemo={requestDemoReset} />
          ) : null}
          {activeTripId && !activeTrip && !loadingTrip && !databaseError && section !== "trips" && section !== "settings" ? (
            <div className="section-empty-state"><EmptyState title="Choose a trip to continue" description="Select a trip from the top bar or create a new one to get started." actionLabel="Create a trip" onAction={() => setTripDialog("new")} illustration="compass" /></div>
          ) : null}
        </main>
        <footer className="workspace-footer"><Brand compact /><span>Clear numbers. Better trips.</span><button className="footer-shortcut" type="button" onClick={() => setCommandOpen(true)}><Command size={12} /> K <span>Quick find</span></button></footer>
      </div>

      <button className="mobile-floating-add" type="button" onClick={openExpenseDialog} aria-label="Add an expense"><Plus size={22} /></button>

      {tripDialog ? (
        <TripDialog
          trip={tripDialog === "new" ? null : tripDialog}
          busy={busy}
          onClose={() => setTripDialog(null)}
          onSave={saveTrip}
        />
      ) : null}
      {expenseModal && activeTrip ? (
        <ExpenseDialog
          trip={activeTrip}
          expense={expenseModal.mode === "edit" ? expenseModal.expense : undefined}
          busy={busy}
          onClose={() => setExpenseModal(null)}
          onSave={saveExpense}
        />
      ) : null}
      {participantDialogOpen && activeTrip ? (
        <ParticipantManagerDialog
          trip={activeTrip}
          repayments={settlementData?.repayments ?? []}
          busyId={participantBusyId}
          onClose={() => setParticipantDialogOpen(false)}
          onAdd={addParticipant}
          onUpdate={updateParticipant}
          onRemove={requestRemoveParticipant}
        />
      ) : null}
      {paymentTransfer && activeTrip ? (
        <PaymentDialog
          transfer={paymentTransfer}
          participants={activeTrip.participants}
          onClose={() => setPaymentTransfer(null)}
          onConfirm={recordPayment}
          busy={busyTransferId !== null}
        />
      ) : null}
      {confirmation ? (
        <ConfirmDialog
          title={confirmation.title}
          description={confirmation.description}
          confirmLabel={confirmation.confirmLabel}
          busy={confirmationBusy}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => void executeConfirmation()}
        />
      ) : null}
      {accessKeyRecovery ? (
        <AccessKeyDialog
          tripName={accessKeyRecovery.tripName}
          token={accessKeyRecovery.token}
          onClose={() => setAccessKeyRecovery(null)}
        />
      ) : null}
      {commandOpen ? (
        <CommandPalette
          trips={trips}
          expenses={expenses}
          onClose={() => setCommandOpen(false)}
          onSection={chooseSection}
          onAddExpense={() => { setCommandOpen(false); openExpenseDialog(); }}
          onSelectTrip={(tripId) => { setActiveTripId(tripId); chooseSection("overview"); }}
        />
      ) : null}
      {notice ? <Toast key={noticeSequence} message={notice.message} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}
    </div>
  );
}

function EmptyWorkspace({
  onCreate,
  onDemo,
  hasTrips,
}: {
  onCreate: () => void;
  onDemo: () => void;
  hasTrips: boolean;
}) {
  return (
    <div className="empty-workspace">
      <div className="empty-workspace-art"><span>⌁</span><i /><b>✳</b></div>
      <span className="section-kicker">A LITTLE ROOM FOR THE NEXT ADVENTURE</span>
      <h1>{hasTrips ? "Pick a trip to open" : "Every great trip has a shared tab."}</h1>
      <p>{hasTrips ? "Choose a trip from the top bar, or start a fresh one." : "Keep the crew, the receipts and the payback plan in one place. Start with your own trip or open the Arunachal sample."}</p>
      <div className="empty-workspace-actions">
        <button className="button button-primary" type="button" onClick={onCreate}><Plus size={16} /> Create a trip</button>
        <button className="button button-outline" type="button" onClick={onDemo}><ArrowRight size={15} /> Load Arunachal demo</button>
      </div>
    </div>
  );
}

function ConnectDatabasePanel({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="database-setup-panel">
      <div className="database-setup-illustration"><Brand compact /></div>
      <span className="section-kicker">YOUR LEDGER IS READY WHEN YOU ARE</span>
      <h1>One connection<br />before takeoff.</h1>
      <p>TripSplit uses your MySQL server to keep expenses and repayment history available after refresh and across devices. Configure the local connection to start your first trip.</p>
      <div className="setup-code-block"><span>DATABASE_URL</span><code>mysql://USER:PASSWORD@localhost:3306/tripsplit</code></div>
      <p className="setup-command-line">Then run <code>npm run db:migrate</code> · <code>npm run db:seed</code></p>
      <button className="button button-primary" type="button" onClick={onRetry}>Check the connection <ArrowRight size={16} /></button>
    </section>
  );
}
