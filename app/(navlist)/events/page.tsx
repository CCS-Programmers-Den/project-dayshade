import React from "react";
import EventsMain from "@/components/sections/events/events-main";
import { getEventsTimeline } from "@/lib/events/queries";

export const metadata = {
  title: "Events & Achievements | Programmers' Den",
  description:
    "A celebration of our milestones and proudest moments — browse events and achievements from 2023 to 2026.",
};

export default async function EventsPage() {
  const { years } = await getEventsTimeline();
  return <EventsMain initialData={years} />;
}
