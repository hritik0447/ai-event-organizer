"use client";

import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

const MAX_LENGTH = 1000;

const EXAMPLES = [
  "A weekend React 19 workshop for college students in Bangalore",
  "Sunday morning 5K charity run along Marine Drive, Mumbai",
  "Indie music night with 3 local bands at a cafe in Pune",
  "Startup networking evening for founders and investors in Delhi",
];

export default function AIEventCreator({ onEventGenerated }) {
  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);

  const generateEvent = async () => {
    if (!prompt.trim()) {
      toast.error("Please describe your event");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/generate-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      const data = await response.json().catch(() => ({}));

      // Before, error responses ({ error }) were passed straight into the
      // form and wiped the title/description with `undefined`.
      if (!response.ok || data.error) {
        toast.error(data.error || "Failed to generate event. Please try again.");
        return;
      }

      onEventGenerated(data);
      setIsOpen(false);
      setPrompt("");
    } catch (error) {
      console.error(error);
      toast.error("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !loading && setIsOpen(open)}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Sparkles className="w-4 h-4" />
          Generate with AI
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            AI Event Creator
          </DialogTitle>
          <DialogDescription>
            Describe your event idea and AI will draft the title, description,
            category, capacity and pricing. You can edit everything after.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value.slice(0, MAX_LENGTH))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  generateEvent();
                }
              }}
              placeholder="Example: A tech meetup about React 19 for developers in Bangalore, covering Actions and the new hooks..."
              rows={5}
              className="resize-none"
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground text-right mt-1">
              {prompt.length}/{MAX_LENGTH}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Try an example:</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={loading}
                  onClick={() => setPrompt(example)}
                  className="text-xs rounded-full border px-3 py-1 text-muted-foreground hover:text-foreground hover:border-purple-500 transition-colors text-left"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setIsOpen(false)}
              className="flex-1"
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={generateEvent}
              disabled={loading || !prompt.trim()}
              className="flex-1 gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
