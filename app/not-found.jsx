import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-4">
        <div className="text-6xl">🔍</div>
        <h1 className="text-2xl font-bold">Page not found</h1>
        <p className="text-muted-foreground">
          This event may have been deleted, or the link is wrong.
        </p>
        <Button asChild>
          <Link href="/explore">Explore events</Link>
        </Button>
      </div>
    </div>
  );
}
