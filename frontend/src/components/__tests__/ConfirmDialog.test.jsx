import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ConfirmDialog from "../ConfirmDialog";

describe("ConfirmDialog", () => {
  it("renders nothing when closed", () => {
    render(<ConfirmDialog open={false} title="Hi" message="Body" />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows title, message and both action buttons when open", () => {
    render(
      <ConfirmDialog open title="Cancel booking?" message="This cannot be undone." />
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Cancel booking?")).toBeInTheDocument();
    expect(screen.getByText("This cannot be undone.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("calls onConfirm when confirm clicked", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog open title="T" message="M" onConfirm={onConfirm} onCancel={vi.fn()} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when cancel clicked", () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog open title="T" message="M" onConfirm={vi.fn()} onCancel={onCancel} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel on backdrop click and Escape key", () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog open title="T" message="M" onConfirm={vi.fn()} onCancel={onCancel} />
    );
    fireEvent.click(screen.getByRole("dialog"));
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("shows busy state and disables buttons", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        title="T"
        message="M"
        busy
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByRole("button", { name: /working/i })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /working/i }));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
