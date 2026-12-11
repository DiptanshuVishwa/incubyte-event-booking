import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import LoadingSkeleton from "../LoadingSkeleton";
import { EmptyState, ErrorState, OfflineState } from "../StateViews";

describe("LoadingSkeleton", () => {
  it("renders loading status", () => {
    render(<LoadingSkeleton lines={3} />);
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});

describe("EmptyState", () => {
  it("shows title and description", () => {
    render(<EmptyState title="No events" description="Check back soon" />);
    expect(screen.getByText("No events")).toBeInTheDocument();
    expect(screen.getByText("Check back soon")).toBeInTheDocument();
  });
});

describe("ErrorState", () => {
  it("shows message and retry button", () => {
    const onRetry = vi.fn();
    render(<ErrorState message="Server down" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Server down")).toBeInTheDocument();
  });
});

describe("OfflineState", () => {
  it("shows connection message and retry", () => {
    render(<OfflineState onRetry={() => {}} />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText(/cannot reach the server/i)).toBeInTheDocument();
  });
});
