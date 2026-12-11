import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EventCard from "../EventCard";

const futureEvent = {
  id: "e1",
  name: "Midnight Bass",
  category: "Music",
  venue: "Blue Frog",
  dateTime: "2099-06-15T18:30:00.000Z",
  timezone: "Asia/Kolkata",
  ticketPrice: "499.00",
  totalCapacity: 100,
  seatsAvailable: 42,
};

function renderCard(event) {
  return render(
    <MemoryRouter>
      <EventCard event={event} />
    </MemoryRouter>
  );
}

describe("EventCard", () => {
  it("renders event name, category, venue, price and seat count", () => {
    renderCard(futureEvent);
    expect(screen.getByText("Midnight Bass")).toBeInTheDocument();
    expect(screen.getByText("Music")).toBeInTheDocument();
    expect(screen.getByText("Blue Frog")).toBeInTheDocument();
    expect(screen.getByText(/499\.00/i)).toBeInTheDocument();
    expect(screen.getByText(/42 of 100 seats left/i)).toBeInTheDocument();
  });

  it("shows Sold out when seatsAvailable is 0", () => {
    renderCard({ ...futureEvent, seatsAvailable: 0 });
    const soldOutLabels = screen.getAllByText("Sold out");
    expect(soldOutLabels.length).toBeGreaterThan(0);
  });

  it("shows Started label for events already in progress", () => {
    renderCard({ ...futureEvent, dateTime: "2020-01-01T00:00:00.000Z" });
    expect(screen.getByText("Started")).toBeInTheDocument();
  });
});
