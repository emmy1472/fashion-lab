# Fashion Lab

**An all-in-one fashion technology platform for designers, tailors, brands, stylists and their clients.** It brings 2D garment design, made-to-measure measurements, 3D previews, talent discovery, real-time collaboration and production tracking into one workspace.

🔗 **Live demo:** https://fashion-lab-eta.vercel.app

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?logo=threedotjs&logoColor=white)

## What it does

| Module | Description |
|---|---|
| **Design Studio** | SVG garment canvas scaled to physical inches, with front/back views, zone colour fills, artwork placement, text tools and export to PNG, SVG, PDF or ZIP |
| **3D Preview** | Three.js viewport for previewing garments |
| **Measurements & Fitting** | Body-measurement profiles that drive made-to-measure patterns |
| **Projects & Production** | Lifecycle tracking from brief to design, approval, production and delivery |
| **Marketplace & Showroom** | Discovery of verified designers, tailors and models, plus commission requests |
| **Messages** | Real-time client and designer conversations (Supabase Realtime) |
| **AI garment arrangement** | Claude reads a flat pattern (outlines, edges, seams) and positions each piece around a 3D mannequin before the cloth simulation sews it together |
| **Admin** | Verification, moderation and platform administration |

## Architecture

- **Next.js 16 App Router:** Server Components for public pages, route groups for `(platform)` and admin, and Route Handlers for the API (`/api/ai`, `/api/projects`, `/api/measurements`, `/api/materials`)
- **Supabase:** PostgreSQL with Row Level Security on every table, SSR auth with HttpOnly cookies, Storage and Realtime
- **Shared TypeScript contracts** between the studio renderer, database schema and UI
- **Security:** rate limiting, SSRF guards and upload validation

Full design documents are in [`04-research/`](04-research), covering the workspace inventory, technical audit, feature comparison, licence and security review, master architecture and roadmap.

## Repository layout

```
fashion-lab/
├── 05-platform/fashion-lab/   ⭐ The main platform (my own work: Next.js + Supabase)
├── 03-production-platform/    Earlier prototypes (FeyseFit, LetDesign) and the Medo reference platform
├── 01-web-apps/               Smaller web tools (cloPRO)
├── 02-pattern-design/         Open-source pattern engines studied for integration
└── 04-research/               Architecture, audits and roadmap
```

> **Third-party code:** `02-pattern-design/` (FreeSewing, Seamly2D, OpenSew) and `03-production-platform/medo` are open-source projects kept here as references during research. They keep their original licences and authors. My own code is in `05-platform/`, `03-production-platform/feysefit`, `03-production-platform/LetDesign`, `01-web-apps/` and `04-research/`.

## Getting started

```bash
git clone https://github.com/emmy1472/fashion-lab.git
cd fashion-lab/05-platform/fashion-lab
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
ANTHROPIC_API_KEY=
```

Apply the database migrations in `supabase/migrations` to your Supabase project, then run:

```bash
npm run dev
```

Open http://localhost:3000.

## Roadmap

See [`04-research/06-development-roadmap.md`](04-research/06-development-roadmap.md).
