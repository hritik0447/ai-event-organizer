import { query } from "./_generated/server";
import { v } from "convex/values";
import { toPublicEvent } from "./lib/validation";

// Search upcoming events by title
export const searchEvents = query({
  args: {
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const text = args.query.trim().slice(0, 100);
    if (text.length < 2) return [];

    const limit = Math.min(Math.max(args.limit ?? 5, 1), 20);
    const now = Date.now();

    const results = await ctx.db
      .query("events")
      .withSearchIndex("search_title", (q) => q.search("title", text))
      .filter((q) => q.gte(q.field("endDate"), now))
      .take(limit);

    return results.map(toPublicEvent);
  },
});
