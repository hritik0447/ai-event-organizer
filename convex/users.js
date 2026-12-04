import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getCurrentUserOrNull, getCurrentUserOrThrow } from "./lib/auth";
import { CATEGORY_IDS, assert, cleanString } from "./lib/validation";

const locationValidator = v.object({
  city: v.string(),
  state: v.optional(v.string()),
  country: v.string(),
});

function cleanLocation(location) {
  return {
    city: cleanString(location.city, { field: "City", min: 1, max: 100 }),
    state: location.state
      ? cleanString(location.state, { field: "State", max: 100 })
      : undefined,
    country: cleanString(location.country, { field: "Country", min: 1, max: 100 }),
  };
}

// Store or update user from Clerk
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Called storeUser without authentication present");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (user !== null) {
      // Only patch fields that actually changed
      const updates = {};
      const name = identity.name ?? "Anonymous";
      const email = identity.email ?? "";
      if (user.name !== name) updates.name = name;
      if (user.email !== email) updates.email = email;
      if (user.imageUrl !== identity.pictureUrl) {
        updates.imageUrl = identity.pictureUrl;
      }

      if (Object.keys(updates).length > 0) {
        updates.updatedAt = Date.now();
        await ctx.db.patch(user._id, updates);
      }

      return user._id;
    }

    return await ctx.db.insert("users", {
      email: identity.email ?? "",
      tokenIdentifier: identity.tokenIdentifier,
      name: identity.name ?? "Anonymous",
      imageUrl: identity.pictureUrl,
      hasCompletedOnboarding: false,
      freeEventsCreated: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

// Get current authenticated user (null when signed out)
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    return await getCurrentUserOrNull(ctx);
  },
});

// Complete onboarding (attendee preferences)
export const completeOnboarding = mutation({
  args: {
    location: locationValidator,
    interests: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);

    const interests = [...new Set(args.interests)];
    assert(interests.length >= 3, "Please pick at least 3 interests");
    assert(
      interests.every((i) => CATEGORY_IDS.includes(i)),
      "Invalid interest selected"
    );

    await ctx.db.patch(user._id, {
      location: cleanLocation(args.location),
      interests,
      hasCompletedOnboarding: true,
      updatedAt: Date.now(),
    });

    return user._id;
  },
});

// Update only the saved location (used by the header location picker).
// Previously the header re-ran completeOnboarding, which silently did nothing
// for users who hadn't finished onboarding yet.
export const updateLocation = mutation({
  args: { location: locationValidator },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    await ctx.db.patch(user._id, {
      location: cleanLocation(args.location),
      updatedAt: Date.now(),
    });
    return user._id;
  },
});
