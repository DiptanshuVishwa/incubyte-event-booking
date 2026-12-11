import { AlertCircle, Inbox, WifiOff } from "lucide-react";
import LoadingSkeleton from "./LoadingSkeleton";

export function EmptyState({ title, description }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Inbox className="mb-4 h-10 w-10 text-base-700" aria-hidden />
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-dim">{description}</p>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center" role="alert">
      <AlertCircle className="mb-4 h-10 w-10 text-red-400" aria-hidden />
      <h3 className="font-display text-lg font-semibold text-ink">Something went wrong</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-dim">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-6 rounded-full border border-base-700 px-6 py-2 text-sm font-medium text-ink hover:border-accent-500 hover:text-accent-500"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function OfflineState({ onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center" role="alert">
      <WifiOff className="mb-4 h-10 w-10 text-base-700" aria-hidden />
      <h3 className="font-display text-lg font-semibold text-ink">Cannot reach the server</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-dim">
        Check your connection and try again.
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-6 rounded-full border border-base-700 px-6 py-2 text-sm font-medium text-ink hover:border-accent-500 hover:text-accent-500"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export { LoadingSkeleton };
