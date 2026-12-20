"use client";

import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, MapPin, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { formatPaise } from "@/lib/calculations/money";
import { formatDateRange } from "@/lib/money-input";
import type { Trip } from "@/types/trips";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";

type TripStatus = "upcoming" | "active" | "completed";

function getStatus(trip: Trip): TripStatus {
  const today = new Date().toISOString().slice(0, 10);
  if (trip.startDate && trip.startDate.slice(0, 10) > today) return "upcoming";
  if (trip.endDate && trip.endDate.slice(0, 10) < today) return "completed";
  return "active";
}

export function TripsView({
  trips,
  activeTripId,
  onSelect,
  onCreate,
  onEdit,
  onDelete,
}: {
  trips: Trip[];
  activeTripId: string | null;
  onSelect: (tripId: string) => void;
  onCreate: () => void;
  onEdit: (trip: Trip) => void;
  onDelete: (trip: Trip) => void;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TripStatus>("all");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const filteredTrips = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return trips.filter((trip) => {
      const matchesSearch =
        !search ||
        [trip.name, trip.destination, ...trip.participants.map((person) => person.name)]
          .some((value) => value.toLocaleLowerCase().includes(search));
      const matchesStatus = statusFilter === "all" || getStatus(trip) === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [query, statusFilter, trips]);

  return (
    <div className="view-stack">
      <section className="page-intro-row">
        <div>
          <span className="section-kicker">ALL YOUR GETAWAYS, IN ONE PLACE</span>
          <h1>My trips</h1>
          <p>Every place you’ve been, and every plan that’s still ahead.</p>
        </div>
        <button className="button button-primary" type="button" onClick={onCreate}><Plus size={17} /> New trip</button>
      </section>

      <section className="surface-card trip-list-panel">
        <div className="list-toolbar">
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a trip or traveller" aria-label="Search trips" />
          </label>
          <label className="select-filter">
            <span className="sr-only">Filter trips by status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | TripStatus)}>
              <option value="all">Every trip</option>
              <option value="upcoming">Upcoming</option>
              <option value="active">In progress</option>
              <option value="completed">Completed</option>
            </select>
          </label>
        </div>
        {filteredTrips.length ? (
          <div className="trip-card-grid">
            {filteredTrips.map((trip, index) => {
              const status = getStatus(trip);
              return (
                <article className={`trip-card trip-card-${index % 4} ${activeTripId === trip.id ? "is-current" : ""}`} key={trip.id}>
                  <div className="trip-card-art" aria-hidden="true">
                    <span className="trip-card-sun" />
                    <span className="trip-card-mountain" />
                    <span className="trip-card-route">⌁</span>
                    <span className="trip-card-pin"><MapPin size={14} /></span>
                  </div>
                  <div className="trip-card-top">
                    <span className={`trip-status status-${status}`}>{status === "active" ? "In progress" : status}</span>
                    <button className="icon-button trip-menu-button" type="button" aria-label={`More options for ${trip.name}`} onClick={() => setOpenMenuId(openMenuId === trip.id ? null : trip.id)}>
                      <MoreHorizontal size={18} />
                    </button>
                    {openMenuId === trip.id ? (
                      <div className="trip-card-menu">
                        <button type="button" onClick={() => { setOpenMenuId(null); onEdit(trip); }}>Edit trip</button>
                        <button type="button" className="menu-danger" onClick={() => { setOpenMenuId(null); onDelete(trip); }} disabled={trip.isDemo}><Trash2 size={14} /> Delete trip</button>
                      </div>
                    ) : null}
                  </div>
                  <button className="trip-card-main" type="button" onClick={() => onSelect(trip.id)}>
                    <h2>{trip.name}</h2>
                    <span className="trip-card-destination"><MapPin size={14} />{trip.destination}</span>
                    <span className="trip-card-date"><CalendarDays size={14} />{formatDateRange(trip.startDate, trip.endDate)}</span>
                  </button>
                  <div className="trip-card-bottom">
                    <div className="trip-card-avatars">
                      {trip.participants.slice(0, 4).map((person) => <Avatar key={person.id} name={person.name} size="sm" />)}
                      {trip.participants.length > 4 ? <span className="avatar-more">+{trip.participants.length - 4}</span> : null}
                      <span className="trip-card-count">{trip.participants.length} travellers</span>
                    </div>
                    <div className="trip-card-spend"><span>SPENT</span><strong>{formatPaise(trip.totalSpendPaise)}</strong></div>
                  </div>
                  <button className="trip-card-open" type="button" onClick={() => onSelect(trip.id)} aria-label={`Open ${trip.name}`}>
                    Open trip <ArrowRight size={14} />
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title={query || statusFilter !== "all" ? "No trips match that search" : "Your next story starts here"}
            description={query || statusFilter !== "all" ? "Try a different trip name, traveller or status." : "Create a trip, invite the group and keep every shared cost together."}
            actionLabel={query || statusFilter !== "all" ? undefined : "Create your first trip"}
            onAction={query || statusFilter !== "all" ? undefined : onCreate}
            illustration={query || statusFilter !== "all" ? "search" : "compass"}
          />
        )}
      </section>
    </div>
  );
}
