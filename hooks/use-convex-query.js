import { useQuery, useMutation } from "convex/react";
import { useState, useCallback } from "react";

// Thin wrapper around Convex's useQuery.
// The old version copied the result into state inside a useEffect, which
// caused an extra render (one frame of stale data) on every update. Convex
// throws query errors during render, so they are caught by error boundaries.
export const useConvexQuery = (query, ...args) => {
  const data = useQuery(query, ...args);
  const skipped = args[0] === "skip";
  return {
    data,
    isLoading: !skipped && data === undefined,
  };
};

// Mutation wrapper that tracks loading/error state.
// It no longer shows a toast itself — every caller already does, so errors
// used to appear twice.
export const useConvexMutation = (mutation) => {
  const mutationFn = useMutation(mutation);
  const [data, setData] = useState(undefined);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const mutate = useCallback(
    async (...args) => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await mutationFn(...args);
        setData(response);
        return response;
      } catch (err) {
        setError(err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [mutationFn]
  );

  return { mutate, data, isLoading, error };
};

// Convex wraps server errors as "[CONVEX M(...)] Uncaught Error: <msg> at handler".
// Pull out just the human-readable part for toasts.
export function getErrorMessage(error, fallback = "Something went wrong") {
  const raw = error?.data || error?.message || "";
  if (typeof raw !== "string" || !raw) return fallback;
  const match = raw.match(/Uncaught Error:\s*([\s\S]*?)(?:\s+at\s|\n|$)/);
  return (match ? match[1] : raw).trim() || fallback;
}
