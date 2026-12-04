// Shared auth helpers for Convex functions.
//
// Previously every function did `ctx.runQuery(internal.users.getCurrentUser)`.
// That (a) referenced a *public* query through `internal`, (b) added an extra
// function call per request, and (c) returned `null` for signed-out users,
// which then crashed with "Cannot read properties of null (reading '_id')".
// These helpers read the user directly and fail with a clear message.

export async function getCurrentUserOrNull(ctx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier)
    )
    .unique();
}

export async function getCurrentUserOrThrow(ctx) {
  const user = await getCurrentUserOrNull(ctx);
  if (!user) {
    throw new Error("You must be signed in to do this");
  }
  return user;
}

// Pro status is decided on the SERVER from the Clerk JWT, never from a
// client-supplied flag (the old `hasPro` argument let anyone bypass limits
// by calling the mutation with `hasPro: true`).
//
// To enable it, add a claim to the "convex" JWT template in Clerk, e.g.
//   { "plan": "{{user.public_metadata.plan}}" }
// and set public_metadata.plan = "pro" for paying users (or map it from
// Clerk Billing). Until then every user is treated as Free.
export async function isProUser(ctx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return false;
  const plan = identity.plan ?? identity.pla;
  if (typeof plan !== "string") return false;
  return plan === "pro" || plan.split(",").some((p) => p.trim() === "u:pro");
}
