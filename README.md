# Eventra — AI-Powered Event Management Platform

Eventra is a full-stack event management platform where organizers can create, publish, and manage events — with AI-assisted event creation, real-time attendee tracking, and QR-code based check-in.

🔗 **Live Demo:** [your-vercel-link.vercel.app](https://ai-event-organizer-neon.vercel.app/)
📂 **Repository:** [github.com/hritik0447/ai-event-organizer](https://github.com/hritik0447/ai-event-organizer)

---

## ✨ Features

- **AI-assisted event creation** — describe your event in one line and Google Gemini generates the title, description, category, and suggested capacity
- **Authentication** — secure sign-up/sign-in with Clerk
- **Real-time database** — built on Convex, so attendee counts and check-in stats update live, no manual refresh
- **Free & paid ticketing** — organizers can set events as free or paid
- **QR-code ticketing** — every registration generates a unique QR ticket
- **Organizer dashboard** — live capacity tracking, check-in rate, and a searchable/exportable attendee list
- **QR check-in system** — organizers scan attendee QR codes (or check in manually) to verify entries in real time
- **Auto-sourced cover images** — relevant event images pulled from Unsplash

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Next.js](https://nextjs.org/) (App Router) |
| Database / Backend | [Convex](https://convex.dev/) (real-time, reactive) |
| Authentication | [Clerk](https://clerk.com/) |
| AI | [Google Gemini API](https://ai.google.dev/) |
| Styling | Tailwind CSS + shadcn/ui |
| Images | Unsplash API |
| QR Scanning | html5-qrcode |
| Deployment | Vercel |

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- Accounts (free tier is enough) for: [Convex](https://convex.dev/), [Clerk](https://clerk.com/), [Unsplash Developers](https://unsplash.com/developers), [Google AI Studio](https://aistudio.google.com/)

### 1. Clone the repo
```bash
git clone https://github.com/hritik0447/ai-event-organizer.git
cd ai-event-organizer
```

### 2. Install dependencies
```bash
npm install
```

### 3. Set up environment variables
Create a `.env.local` file in the root directory:

```env
CONVEX_DEPLOYMENT=
NEXT_PUBLIC_CONVEX_URL=

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
CLERK_JWT_ISSUER_DOMAIN=

NEXT_PUBLIC_UNSPLASH_ACCESS_KEY=
GEMINI_API_KEY=
```

> Clerk's JWT issuer domain must be created under the **same Clerk application** as your publishable/secret keys — check Clerk Dashboard → Configure → Developers → JWT Templates → create a **Convex** template, and copy the Issuer URL from there.

### 4. Run Convex
In one terminal:
```bash
npx convex dev
```
This provisions your Convex deployment and keeps your backend functions in sync.

### 5. Run the app
In a second terminal:
```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

---

## 📐 Architecture Overview

- **Auth sync:** Clerk handles login; a `useStoreUser` hook mirrors the authenticated user into Convex on first sign-in. Every Convex request is authorized via a Clerk-issued JWT, verified against the configured issuer domain.
- **Database:** Three core Convex tables — `users`, `events`, `registrations` — with indexes for organizer lookups, category filtering, slug lookups, and full-text search on event titles.
- **AI generation:** A Next.js API route (`/api/generate-event`) sends a structured prompt to Gemini and parses the JSON response into form fields, with automatic retry/model-fallback on transient AI service errors.
- **Check-in:** Each registration gets a unique ticket ID rendered as a QR code; check-in verifies the scanned ID against the database before marking attendance, preventing duplicate or invalid entries.

---

## 🙌 Acknowledgements

Built on top of a community tutorial as a starting point, then extended, debugged, and deployed independently — including fixing authentication configuration issues, a user-creation race condition, migrating off a deprecated Gemini SDK/model, and several data-validation bugs surfaced during real end-to-end testing.
