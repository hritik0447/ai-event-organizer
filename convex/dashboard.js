import { query } from "./_generated/server";
import { v } from "convex/values";
import { getCurrentUserOrThrow } from "./lib/auth";

// Get event with detailed stats for the organizer dashboard.
// Time-based flags (is it today? how long until it starts?) are computed in
// the browser: the server runs in UTC, so "today" here was wrong for IST
// users, and Convex caches query results so Date.now() here goes stale.
export const getEventDashboard = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);

    const event = await ctx.db.get(args.eventId);
    if (!event) return null;
    if (event.organizerId !== user._id) {
      throw new Error("You are not authorized to view this dashboard");
    }

    const registrations = await ctx.db
      .query("registrations")
      .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
      .collect();

    const confirmed = registrations.filter((r) => r.status === "confirmed");
    const totalRegistrations = confirmed.length;
    const checkedInCount = confirmed.filter((r) => r.checkedIn).length;
    const cancelledCount = registrations.length - totalRegistrations;

    const ticketPrice =
      event.ticketType === "paid" && event.ticketPrice ? event.ticketPrice : 0;

    return {
      event,
      stats: {
        totalRegistrations,
        checkedInCount,
        pendingCount: totalRegistrations - checkedInCount,
        cancelledCount,
        capacity: event.capacity,
        checkInRate:
          totalRegistrations > 0
            ? Math.round((checkedInCount / totalRegistrations) * 100)
            : 0,
        // Tickets are paid at the venue, so "collected" = checked-in people
        collectedRevenue: checkedInCount * ticketPrice,
        expectedRevenue: totalRegistrations * ticketPrice,
      },
    };
  },
});
