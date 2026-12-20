"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowRight,
  BarChart3,
  CircleDollarSign,
  Compass,
  Command,
  ReceiptText,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import type { Expense, Trip } from "@/types/trips";

export type AppSection = "overview" | "trips" | "expenses" | "settlements" | "analytics" | "history" | "settings";

type CommandItem = {
  id: string;
  label: string;
  hint: string;
  icon: typeof Compass;
  action: () => void;
};

const sectionCommands: {
  id: AppSection;
  label: string;
  hint: string;
  icon: typeof Compass;
}[] = [
  { id: "overview", label: "Trip overview", hint: "View your dashboard", icon: Compass },
  { id: "trips", label: "My trips", hint: "Browse all getaways", icon: Users },
  { id: "expenses", label: "Expense history", hint: "Search the ledger", icon: ReceiptText },
  { id: "settlements", label: "Settlement center", hint: "See who pays whom", icon: CircleDollarSign },
  { id: "analytics", label: "Trip insights", hint: "Explore spending patterns", icon: BarChart3 },
  { id: "settings", label: "Settings", hint: "Preferences and demo tools", icon: Settings },
];

export function CommandPalette({
  trips,
  expenses,
  onClose,
  onSection,
  onAddExpense,
  onSelectTrip,
}: {
  trips: Trip[];
  expenses: Expense[];
  onClose: () => void;
  onSection: (section: AppSection) => void;
  onAddExpense: () => void;
  onSelectTrip: (tripId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const commands = useMemo<CommandItem[]>(() => {
    const defaults: CommandItem[] = [
      ...sectionCommands.map((command) => ({
        ...command,
        action: () => onSection(command.id),
      })),
      {
        id: "add-expense",
        label: "Add an expense",
        hint: "Quickly log a shared cost",
        icon: ReceiptText,
        action: onAddExpense,
      },
    ];
    const search = query.trim().toLocaleLowerCase();
    const matchingTrips = trips
      .filter((trip) => !search || `${trip.name} ${trip.destination}`.toLocaleLowerCase().includes(search))
      .map<CommandItem>((trip) => ({
        id: `trip-${trip.id}`,
        label: trip.name,
        hint: trip.destination,
        icon: Compass,
        action: () => onSelectTrip(trip.id),
      }));
    const matchingExpenses = expenses
      .filter((expense) => search && expense.title.toLocaleLowerCase().includes(search))
      .slice(0, 5)
      .map<CommandItem>((expense) => ({
        id: `expense-${expense.id}`,
        label: expense.title,
        hint: `${expense.category} · ${expense.paidBy.name}`,
        icon: ReceiptText,
        action: () => onSection("expenses"),
      }));
    const filteredDefaults = search
      ? defaults.filter((item) => `${item.label} ${item.hint}`.toLocaleLowerCase().includes(search))
      : defaults;
    return [...filteredDefaults, ...matchingTrips.slice(0, 5), ...matchingExpenses];
  }, [expenses, onAddExpense, onSection, onSelectTrip, query, trips]);

  useEffect(() => {
    searchRef.current?.focus();
  }, []);
  const activeIndex = commands.length ? selectedIndex % commands.length : 0;

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((index) => commands.length ? (index + 1) % commands.length : 0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((index) => commands.length ? (index - 1 + commands.length) % commands.length : 0);
    } else if (event.key === "Enter" && commands[activeIndex]) {
      event.preventDefault();
      commands[activeIndex].action();
      onClose();
    }
  }

  return (
    <div className="dialog-backdrop palette-backdrop" onMouseDown={onClose}>
      <section
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="palette-search">
          <Search size={18} />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search trips, expenses or actions…"
            aria-label="Search trips, expenses or actions"
            aria-controls="palette-options"
            aria-activedescendant={commands[activeIndex] ? `command-${commands[activeIndex].id}` : undefined}
          />
          <kbd>ESC</kbd>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close command palette"><X size={17} /></button>
        </div>
        <div className="palette-results" id="palette-options" role="listbox" aria-label="Commands">
          {commands.length ? commands.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                role="option"
                aria-selected={activeIndex === index}
                className={`palette-result ${activeIndex === index ? "is-active" : ""}`}
                id={`command-${item.id}`}
                key={item.id}
                onMouseEnter={() => setSelectedIndex(index)}
                onClick={() => { item.action(); onClose(); }}
              >
                <span className="palette-result-icon"><Icon size={16} /></span>
                <span><strong>{item.label}</strong><small>{item.hint}</small></span>
                {index === activeIndex ? <ArrowRight size={15} /> : null}
              </button>
            );
          }) : <p className="palette-no-results">No matches. Try a trip name or an action.</p>}
        </div>
        <div className="palette-footer"><span><Command size={13} /> K</span><span>Navigate with ↑ ↓</span><span>Enter to open</span></div>
      </section>
    </div>
  );
}
