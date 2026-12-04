import { query } from "./_generated/server";
import { v } from "convex/values";
import { toPublicEvent } from "./lib/validation";

// All queries use an index *range* (startDate >= now) instead of a full-table
// .filter(), so Convex only reads upcoming events.
// Events that started but haven't ended are still shown ("happening now").
const LOOKBACK_MS = 12 * 60 * 60 * 1000;

function clampLimit(limit, fallback, max = 50) {
  if (!limit || limit < 1) return fallback;
  return Math.min(Math.floor(limit), max);
}

async function upcomingEvents(ctx) {
  const now = Date.now();
  const events = await ctx.db
    .query("events")
    .withIndex("by_start_date", (q) => q.gte("startDate", now - LOOKBACK_MS))
    .collect();
  return events.filter((e) => e.endDate >= now).map(toPublicEvent);
}

const byPopularity = (a, b) =>
  b.registrationCount - a.registrationCount || a.startDate - b.startDate;

// Featured: most registrations among upcoming events
export const getFeaturedEvents = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const events = await upcomingEvents(ctx);
    return events.sort(byPopularity).slice(0, clampLimit(args.limit, 3));
  },
});

// Events in a city (or whole state), soonest first
export const getEventsByLocation = query({
  args: {
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let events = await upcomingEvents(ctx);

    if (args.city) {
      const city = args.city.toLowerCase();
      events = events.filter((e) => e.city.toLowerCase() === city);
    } else if (args.state) {
      const state = args.state.toLowerCase();
      events = events.filter((e) => e.state?.toLowerCase() === state);
    }

    return events
      .sort((a, b) => a.startDate - b.startDate)
      .slice(0, clampLimit(args.limit, 4));
  },
});

// Popular events
export const getPopularEvents = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const events = await upcomingEvents(ctx);
    return events.sort(byPopularity).slice(0, clampLimit(args.limit, 6));
  },
});

// Events in a category, soonest first
export const getEventsByCategory = query({
  args: {
    category: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const events = await ctx.db
      .query("events")
      .withIndex("by_category", (q) => q.eq("category", args.category))
      .collect();

    return events
      .filter((e) => e.endDate >= now)
      .map(toPublicEvent)
      .sort((a, b) => a.startDate - b.startDate)
      .slice(0, clampLimit(args.limit, 12));
  },
});

// Number of upcoming events per category
export const getCategoryCounts = query({
  args: {},
  handler: async (ctx) => {
    const events = await upcomingEvents(ctx);
    const counts = {};
    for (const event of events) {
      counts[event.category] = (counts[event.category] || 0) + 1;
    }
    return counts;
  },
});
