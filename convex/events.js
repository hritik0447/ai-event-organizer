import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import {
  getCurrentUserOrNull,
  getCurrentUserOrThrow,
  isProUser,
} from "./lib/auth";
import {
  CATEGORY_IDS,
  DEFAULT_THEME_COLOR,
  FREE_EVENT_LIMIT,
  assert,
  cleanString,
  isSafeHttpUrl,
  isValidHexColor,
  optionalString,
  slugify,
} from "./lib/validation";

const MAX_CAPACITY = 100000;
const MAX_TICKET_PRICE = 1000000;

// Create a new event
export const createEvent = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    category: v.string(),
    tags: v.array(v.string()),
    startDate: v.number(),
    endDate: v.number(),
    timezone: v.string(),
    locationType: v.union(v.literal("physical"), v.literal("online")),
    venue: v.optional(v.string()),
    address: v.optional(v.string()),
    city: v.string(),
    state: v.optional(v.string()),
    country: v.string(),
    capacity: v.number(),
    ticketType: v.union(v.literal("free"), v.literal("paid")),
    ticketPrice: v.optional(v.number()),
    coverImage: v.optional(v.string()),
    themeColor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const hasPro = await isProUser(ctx);

    // --- Plan limits (decided on the server) ---
    if (!hasPro && user.freeEventsCreated >= FREE_EVENT_LIMIT) {
      throw new Error(
        "Free event limit reached. Please upgrade to Pro to create more events."
      );
    }

    let themeColor = DEFAULT_THEME_COLOR;
    if (args.themeColor && args.themeColor !== DEFAULT_THEME_COLOR) {
      assert(
        hasPro,
        "Custom theme colors are a Pro feature. Please upgrade to Pro."
      );
      assert(isValidHexColor(args.themeColor), "Invalid theme color");
      themeColor = args.themeColor;
    }

    // --- Field validation ---
    const title = cleanString(args.title, { field: "Title", min: 5, max: 120 });
    const description = cleanString(args.description, {
      field: "Description",
      min: 20,
      max: 5000,
    });
    assert(CATEGORY_IDS.includes(args.category), "Invalid category");

    const now = Date.now();
    assert(
      Number.isFinite(args.startDate) && Number.isFinite(args.endDate),
      "Invalid dates"
    );
    // Small grace period for clock skew between browser and server
    assert(args.startDate > now - 5 * 60 * 1000, "Start time must be in the future");
    assert(args.endDate > args.startDate, "End time must be after start time");

    assert(
      Number.isInteger(args.capacity) &&
        args.capacity >= 1 &&
        args.capacity <= MAX_CAPACITY,
      `Capacity must be a whole number between 1 and ${MAX_CAPACITY}`
    );

    let ticketPrice;
    if (args.ticketType === "paid") {
      assert(
        typeof args.ticketPrice === "number" &&
          args.ticketPrice > 0 &&
          args.ticketPrice <= MAX_TICKET_PRICE,
        "Paid events need a ticket price greater than 0"
      );
      ticketPrice = Math.round(args.ticketPrice * 100) / 100;
    }

    const venue = optionalString(args.venue, { field: "Venue link", max: 2000 });
    assert(!venue || isSafeHttpUrl(venue), "Venue / meeting link must be a valid http(s) URL");
    if (args.locationType === "online") {
      assert(venue, "Online events need a meeting link");
    }

    const coverImage = optionalString(args.coverImage, { field: "Cover image", max: 2000 });
    assert(
      !coverImage || coverImage.startsWith("https://images.unsplash.com/"),
      "Cover image must come from the image picker"
    );

    const tags = [
      ...new Set(
        args.tags
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 10)
      ),
    ];

    // Slug: readable + random suffix, and guaranteed unique
    let slug;
    for (let i = 0; i < 5; i++) {
      const candidate = `${slugify(title)}-${crypto.randomUUID().slice(0, 8)}`;
      const clash = await ctx.db
        .query("events")
        .withIndex("by_slug", (q) => q.eq("slug", candidate))
        .first();
      if (!clash) {
        slug = candidate;
        break;
      }
    }
    assert(slug, "Could not generate a unique link, please try again");

    const eventId = await ctx.db.insert("events", {
      title,
      description,
      slug,
      organizerId: user._id,
      organizerName: user.name,
      category: args.category,
      tags,
      startDate: args.startDate,
      endDate: args.endDate,
      timezone: cleanString(args.timezone, { field: "Timezone", min: 1, max: 64 }),
      locationType: args.locationType,
      venue,
      address: optionalString(args.address, { field: "Address", max: 300 }),
      city: cleanString(args.city, { field: "City", min: 1, max: 100 }),
      state: optionalString(args.state, { field: "State", max: 100 }),
      country: cleanString(args.country, { field: "Country", min: 1, max: 100 }),
      capacity: args.capacity,
      ticketType: args.ticketType,
      ticketPrice,
      registrationCount: 0,
      coverImage,
      themeColor,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.patch(user._id, {
      freeEventsCreated: user.freeEventsCreated + 1,
      updatedAt: now,
    });

    return { eventId, slug };
  },
});

// Get event by slug (public)
export const getEventBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const event = await ctx.db
      .query("events")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
    if (!event) return null;

    // Include the organizer's avatar so the event page can show it
    const organizer = await ctx.db.get(event.organizerId);
    const result = { ...event, organizerImageUrl: organizer?.imageUrl };

    // Online meeting links are only sent to the organizer and registered
    // attendees, so they can't be scraped from the public page.
    if (event.locationType === "online") {
      const user = await getCurrentUserOrNull(ctx);
      let canSeeLink = user?._id === event.organizerId;
      if (user && !canSeeLink) {
        const reg = await ctx.db
          .query("registrations")
          .withIndex("by_event_user", (q) =>
            q.eq("eventId", event._id).eq("userId", user._id)
          )
          .first();
        canSeeLink = reg?.status === "confirmed";
      }
      if (!canSeeLink) result.venue = undefined;
    }

    return result;
  },
});

// Get events created by the current user
export const getMyEvents = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrThrow(ctx);

    return await ctx.db
      .query("events")
      .withIndex("by_organizer", (q) => q.eq("organizerId", user._id))
      .order("desc")
      .collect();
  },
});

// Delete event (organizer only)
export const deleteEvent = mutation({
  args: { eventId: v.id("events") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);

    const event = await ctx.db.get(args.eventId);
    if (!event) {
      throw new Error("Event not found");
    }
    if (event.organizerId !== user._id) {
      throw new Error("You are not authorized to delete this event");
    }

    const registrations = await ctx.db
      .query("registrations")
      .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
      .collect();

    for (const registration of registrations) {
      await ctx.db.delete(registration._id);
    }

    await ctx.db.delete(args.eventId);

    // Give the free-plan slot back. The counter tracks events *created*,
    // not free-ticket events, so it must be decremented for paid ones too
    // (the old code only did it for ticketType === "free").
    if (user.freeEventsCreated > 0) {
      await ctx.db.patch(user._id, {
        freeEventsCreated: user.freeEventsCreated - 1,
        updatedAt: Date.now(),
      });
    }

    return { success: true };
  },
});
