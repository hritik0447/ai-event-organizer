"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/hooks/use-convex-query";

// Shown when a page throws (e.g. opening another organizer's dashboard,
// or a network/Convex error) instead of a blank crashed screen.
export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const message = getErrorMessage(error, "Something went wrong");

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-4">
        <div className="text-6xl">😕</div>
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="text-muted-foreground">{message}</p>
        <div className="flex gap-2 justify-center">
          <Button variant="outline" onClick={() => reset()}>
            Try again
          </Button>
          <Button asChild>
            <Link href="/explore">Browse events</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
