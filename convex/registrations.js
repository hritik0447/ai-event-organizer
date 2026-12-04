import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getCurrentUserOrNull, getCurrentUserOrThrow } from "./lib/auth";
import { assert, cleanString, isValidEmail } from "./lib/validation";

// Unguessable ticket ID. The old version used Date.now() + Math.random(),
// which made ticket IDs easy to guess/forge.
function generateQRCode() {
  return `EVT-${crypto.randomUUID().replace(/-/g, "").toUpperCase()}`;
}

async function getOwnedEvent(ctx, user, eventId, action) {
  const event = await ctx.db.get(eventId);
  if (!event) throw new Error("Event not found");
  if (event.organizerId !== user._id) {
    throw new Error(`You are not authorized to ${action}`);
  }
  return event;
}

// Register for an event
export const registerForEvent = mutation({
  args: {
    eventId: v.id("events"),
    attendeeName: v.string(),
    attendeeEmail: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);

    const attendeeName = cleanString(args.attendeeName, {
      field: "Name",
      min: 2,
      max: 100,
    });
    const attendeeEmail = cleanString(args.attendeeEmail, {
      field: "Email",
      min: 1,
      max: 254,
    }).toLowerCase();
    assert(isValidEmail(attendeeEmail), "Please enter a valid email address");

    const event = await ctx.db.get(args.eventId);
    if (!event) throw new Error("Event not found");

    if (event.endDate < Date.now()) {
      throw new Error("This event has already ended");
    }
    if (event.registrationCount >= event.capacity) {
      throw new Error("Event is full");
    }

    const existing = await ctx.db
      .query("registrations")
      .withIndex("by_event_user", (q) =>
        q.eq("eventId", args.eventId).eq("userId", user._id)
      )
      .first();

    if (existing?.status === "confirmed") {
      throw new Error("You are already registered for this event");
    }

    let registrationId;
    if (existing) {
      // Re-activate a previously cancelled registration. Before, users who
      // cancelled could never register again ("already registered").
      registrationId = existing._id;
      await ctx.db.patch(existing._id, {
        attendeeName,
        attendeeEmail,
        qrCode: generateQRCode(), // old ticket stays invalid
        checkedIn: false,
        checkedInAt: undefined,
        status: "confirmed",
        registeredAt: Date.now(),
      });
    } else {
      registrationId = await ctx.db.insert("registrations", {
        eventId: args.eventId,
        userId: user._id,
        attendeeName,
        attendeeEmail,
        qrCode: generateQRCode(),
        checkedIn: false,
        status: "confirmed",
        registeredAt: Date.now(),
      });
    }

    await ctx.db.patch(args.eventId, {
      registrationCount: event.registrationCount + 1,
    });

    return registrationId;
  },
});

// Current user's *active* registration for an event (null if none/cancelled)
export const checkRegistration = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrNull(ctx);
    if (!user) return null;

    const registration = await ctx.db
      .query("registrations")
      .withIndex("by_event_user", (q) =>
        q.eq("eventId", args.eventId).eq("userId", user._id)
      )
      .first();

    return registration?.status === "confirmed" ? registration : null;
  },
});

// Get user's registrations (tickets)
export const getMyRegistrations = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrThrow(ctx);

    const registrations = await ctx.db
      .query("registrations")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .collect();

    const withEvents = await Promise.all(
      registrations.map(async (reg) => ({
        ...reg,
        event: await ctx.db.get(reg.eventId),
      }))
    );

    // Drop tickets whose event was deleted
    return withEvents.filter((r) => r.event !== null);
  },
});

// Cancel registration
export const cancelRegistration = mutation({
  args: { registrationId: v.id("registrations") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);

    const registration = await ctx.db.get(args.registrationId);
    if (!registration) throw new Error("Registration not found");
    if (registration.userId !== user._id) {
      throw new Error("You are not authorized to cancel this registration");
    }
    // Prevent double-decrementing the count
    if (registration.status === "cancelled") {
      return { success: true };
    }
    if (registration.checkedIn) {
      throw new Error("You have already checked in to this event");
    }

    const event = await ctx.db.get(registration.eventId);
    if (!event) throw new Error("Event not found");

    await ctx.db.patch(args.registrationId, { status: "cancelled" });

    if (event.registrationCount > 0) {
      await ctx.db.patch(registration.eventId, {
        registrationCount: event.registrationCount - 1,
      });
    }

    return { success: true };
  },
});

// Get registrations for an event (organizer only)
export const getEventRegistrations = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    await getOwnedEvent(ctx, user, args.eventId, "view registrations");

    return await ctx.db
      .query("registrations")
      .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
      .order("desc")
      .collect();
  },
});

// Check-in attendee with QR code / ticket ID
export const checkInAttendee = mutation({
  args: {
    qrCode: v.string(),
    // When given, the ticket must belong to this event. Stops a ticket for
    // one of the organizer's events being accepted at a different event.
    eventId: v.optional(v.id("events")),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const qrCode = args.qrCode.trim().toUpperCase();

    const registration = await ctx.db
      .query("registrations")
      .withIndex("by_qr_code", (q) => q.eq("qrCode", qrCode))
      .first();

    if (!registration) {
      return { success: false, message: "Invalid ticket — not found" };
    }

    const event = await getOwnedEvent(
      ctx,
      user,
      registration.eventId,
      "check in attendees for this event"
    );

    if (args.eventId && registration.eventId !== args.eventId) {
      return {
        success: false,
        message: `This ticket is for a different event (${event.title})`,
      };
    }

    if (registration.status !== "confirmed") {
      return {
        success: false,
        message: "This ticket was cancelled",
        registration,
      };
    }

    if (registration.checkedIn) {
      return {
        success: false,
        message: `${registration.attendeeName} is already checked in`,
        registration,
      };
    }

    const checkedInAt = Date.now();
    await ctx.db.patch(registration._id, { checkedIn: true, checkedInAt });

    return {
      success: true,
      message: `${registration.attendeeName} checked in`,
      registration: { ...registration, checkedIn: true, checkedInAt },
    };
  },
});

// Undo a check-in (organizer mistake / wrong person scanned)
export const undoCheckIn = mutation({
  args: { registrationId: v.id("registrations") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const registration = await ctx.db.get(args.registrationId);
    if (!registration) throw new Error("Registration not found");
    await getOwnedEvent(ctx, user, registration.eventId, "change check-ins");

    await ctx.db.patch(registration._id, {
      checkedIn: false,
      checkedInAt: undefined,
    });
    return { success: true };
  },
});
