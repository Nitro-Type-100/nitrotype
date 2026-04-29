"use client";

import { useState } from "react";
import { Header } from "@/components/header";
import { useTranslation } from "@/lib/i18n";

import { EventsList } from "./components/EventsList";
import { NoEvents } from "./components/NoEvents";
import { EventsCarousel } from "@/features/events/components/EventsCarousel";
import { useEvents } from "@/features/events/hooks/use-events";
import { EventStatus, EventType, TypingEvent } from "@/features/events/types";
import { useParams, useRouter } from "next/navigation";
import { ActiveFilter } from "./types";
import { labelsByLocale } from "./constants/labels.locale";
import { EventsFilter } from "./components/events-filter";
import { CursorGlow } from "@/components/cursor-glow";

function deriveApiParams(filter: ActiveFilter): {
  status: EventStatus | undefined;
  type: EventType | undefined;
  mine: boolean;
} {
  switch (filter.kind) {
    case "ALL":
      return { status: undefined, type: undefined, mine: false };
    case "TYPE":
      return { status: undefined, type: filter.type, mine: false };
    case "STATUS":
      return { status: filter.status, type: undefined, mine: false };
    case "MINE":
      return { status: undefined, type: undefined, mine: true };
  }
}

export default function EventsPage() {
  const router = useRouter();
  const { locale } = useTranslation();
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>({
    kind: "ALL",
  });
  const [searchQuery, setSearchQuery] = useState("");

  const { status, type } = deriveApiParams(activeFilter);
  const { data: result, isLoading, isError } = useEvents(status, type);
  const { id: eventId } = useParams() as { id: string };

  const events = result?.data ?? [];
  const labels = labelsByLocale[locale];

  // Filtro de search client-side enquanto API não suporta
  const filteredEvents = searchQuery.trim()
    ? events.filter((event) => {
        const q = searchQuery.toLowerCase();
        return (
          event.name.toLowerCase().includes(q) ||
          event.description?.toLowerCase().includes(q)
        );
      })
    : events;

  if (isError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center font-mono text-destructive">
        <p className="text-center">
          Failed to load events. Please try again later.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col overflow-x-hidden">
      <Header />
      <CursorGlow />
      <main className="flex-1 pt-24 pb-12 px-4 md:px-8 max-w-7xl mx-auto w-full">
        <EventsCarousel locale={locale} labels={labels} />

        <EventsFilter
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          labels={labels}
          onCreateEvent={() => router.push("/events/create")}
        />

        {!isLoading && filteredEvents.length > 0 ? (
          <EventsList events={filteredEvents} />
        ) : (
          <NoEvents labels={labels} />
        )}
      </main>
    </div>
  );
}
