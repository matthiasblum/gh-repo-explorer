import type { FetchErrorKind } from "../../lib/types";

type Props = {
  kind: FetchErrorKind;
  message: string;
  onRetry: () => void;
};

export function ErrorState({ kind, message, onRetry }: Props) {
  return (
    <div
      data-testid="error-state"
      data-error-kind={kind}
      role="alert"
      className="rounded-lg border border-red-300 bg-red-50 p-6 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100"
    >
      <p className="font-medium">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        data-testid="retry"
        className="mt-3 rounded-md border border-red-400 px-3 py-1.5 text-sm font-medium hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900"
      >
        Retry
      </button>
    </div>
  );
}
