"use client";

import { CardCarousel } from "@/components/experience/card-carousel";
import { tourDates, tourVisits } from "@/data/educational-tour";

/** The companies from the educational tour; each card's insight opens in a modal. */
export function TourList() {
  return (
    <CardCarousel label="Companies visited" items={tourVisits.map((visit) => ({
      title: visit.company,
      date: tourDates,
      place: visit.place,
      details: <p>{visit.insight}</p>,
    }))} />
  );
}
