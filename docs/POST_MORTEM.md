# FreelanceHub bakeoff post-mortem

**Author:** Nathan Escujuri and team  
**Date:** November 21, 2026  
**Decision:** retain SvelteKit/Svelte for the capstone. The measurements support its performance/resource trade-off; they do not establish a highest final weighted score or a developer-speed winner.

## Phase 1 — The tale of the tape

Stack A is Next.js 16/React 19, Stack B is SvelteKit 3/Svelte 5, and Stack C is Astro 7 SSR. All three bakeoffs used Node.js and the same database technology and primary FreelanceHub workflows. The capstone's future database remains a separate decision.

| Metric                                            |      Stack A — Next.js |        Stack B — SvelteKit |        Stack C — Astro SSR |
| ------------------------------------------------- | ---------------------: | -------------------------: | -------------------------: |
| **Final weighted score**                          |           Not recorded |               Not recorded |               Not recorded |
| **LCP (seconds)**                                 |       1.54 — tied best |           1.54 — tied best |           1.54 — tied best |
| **JS transferred (KiB)**                          |       134.75 — largest |                      40.76 |               0 — smallest |
| **Velocity (hours)**                              |           Not recorded |               Not recorded |               Not recorded |
| **DX frustration (1–5)**                          |           Not recorded |               Not recorded |               Not recorded |
| **Community (1–5), provisional suggested rating** | 5 — highest suggestion | 4 — tied lowest suggestion | 4 — tied lowest suggestion |

The accompanying Excel comparison uses green for best recorded values, red for worst, and gray for missing entries. LCP is tied at the scorecards' two-decimal precision, so there is no red LCP cell. Missing rows cannot have an honest winner or loser. Community numbers were suggestions supplied with the scorecards, not subsequently confirmed user ratings or ecosystem-size measurements.

Additional recorded evidence:

| Metric                                   |      Next.js |    SvelteKit |    Astro SSR |
| ---------------------------------------- | -----------: | -----------: | -----------: |
| Lighthouse Performance (0–100)           |           99 |          100 |          100 |
| Total blocking time (ms)                 |          122 |         1.41 |            0 |
| CLS                                      |            0 |            0 |            0 |
| Warm local TTFB (ms)                     |        10.45 |         3.45 |         6.65 |
| Initial CSS transferred (KiB)            |         3.31 |         2.87 |        10.69 |
| Direct development dependencies          |            2 |           10 |            5 |
| Warm CSS hot reload (ms)                 | Not measured | Not measured |        58.40 |
| Setup ease (1–5), provisional suggestion |            4 |            4 |            4 |
| Readability (1–5)                        | Not recorded | Not recorded | Not recorded |

**Discussion — highest score versus best experience.** No final weighted score was calculated in the saved scorecards: their normalization formula and personal DX inputs were absent. Lighthouse 100 is a performance-category result, not a final weighted score. We therefore cannot claim that SvelteKit had the highest overall score or that the numerical winner matched our feelings. The form allocates 40% to performance, 25% to resources, 25% to developer experience, and 10% to operations. Its 65% combined performance/resources allocation could favor Astro's small delivery footprint, but the actual effect cannot be calculated without its scoring rules and remaining entries.

## Phase 2 — Trade-off analysis

### 1. Velocity versus performance

We cannot identify the fastest implementation because hours were not recorded. AI assisted all rounds, and later rounds reused parts of the schema, styles, service logic, and tests; elapsed chat time would not be a fair substitute for development hours. We cannot label any stack “high efficiency” from the available velocity evidence.

The performance trade-off is measurable. SvelteKit transferred **69.75% less JavaScript than Next.js** (40.76 versus 134.75 KiB), with **98.8% lower measured blocking time** (1.41 versus 122 ms). All three reported 1.54-second LCP. Astro delivered no client JavaScript and zero blocking time, using native document navigation without hydration. That is a real architectural advantage in this implementation, but it is a different interaction model from a hydrated application router.

The team accepts SvelteKit's 40.76 KiB rather than Astro's zero in exchange for a consistent Svelte component/application model for planned dashboard interactions and shared state. The bakeoff did not demonstrate an LCP penalty at reported precision. We will track load and interaction budgets as features grow instead of assuming the framework guarantees speed. The data do not show a developer-speed/user-experience sacrifice because the developer-speed side was never measured.

### 2. The complexity tax

The suggested setup scores were all 4/5; there is no recorded easy-start winner or evidence that easier setup caused a smaller ecosystem. Next.js received the highest provisional community suggestion (5/5 versus 4/5), making it the strongest qualitative fallback for a Week 12 library/support problem. This was not a count of StackOverflow answers or a guarantee that a particular bug has a solution.

Choosing SvelteKit accepts a narrower ecosystem than the team's React/Next alternative as a qualitative risk. We will favor official documentation, maintain a small dependency surface, pin versions, and run early spikes for authentication and the chosen database. Provider/version compatibility should be proved early, not discovered near submission. Direct dev-dependency counts do not resolve complexity: SvelteKit lists framework tooling in that section, while Next.js lists core runtime packages elsewhere.

### 3. The joy factor

The team has already chosen SvelteKit and prepared its shared final-project repository. That establishes the team's working preference; it does not supply missing frustration/readability ratings. We cannot honestly say which codebase each member dreads least without their feedback. The team should confirm its preference through code reviews of the separated Svelte views and the backend integration spike. Personal ratings remain unfilled rather than being presented as measured experience.

## Phase 3 — Future-proofing SvelteKit

### State management at 50+ components — yes, with a deliberate pattern

Keep durable project/client data in the chosen backend, load authorized data on the server, and use component state for local interactions. Use context-scoped reactive state/stores for shared UI state and URL parameters for shareable filters. Do not put per-user state in module-level server globals: a long-lived server can share them across requests. Component count alone is not a scalability test; require cross-user isolation tests and avoid duplicating server data in unrelated client stores. These patterns are covered by [SvelteKit state management](https://svelte.dev/docs/kit/state-management) and [Svelte context](https://svelte.dev/docs/svelte/context).

### Standard authentication providers — yes, with integration work

SvelteKit has documented server hooks/cookies and authentication patterns. Supabase provides an official SvelteKit SSR integration that creates request-specific clients and handles cookies in hooks. This makes it a credible option, not a selected provider or a promise of zero middleware. Confirm compatibility with our SvelteKit 3 version; provider examples using older environment imports may need adaptation. Verify identity, session refresh/logout, invitations, workspace ownership, and client-task visibility in a small integration before enabling forms. See [SvelteKit authentication](https://svelte.dev/docs/kit/auth) and [Supabase's SvelteKit SSR guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=sveltekit).

The current final-project starter intentionally has no database/authentication implementation and only a read-only preview. The successful custom-auth bakeoff is not proof that a new provider is already integrated. The database and identity choices remain open.

### Resume and market relevance — yes for modern web skills

SvelteKit can demonstrate transferable HTML/CSS, JavaScript/TypeScript, HTTP, SSR, forms, cookies, Fetch, authentication, testing, and deployment skills. Its [web-standards documentation](https://svelte.dev/docs/kit/web-standards) explains these underlying APIs. That supports the educational/resume case; it does not establish equal hiring demand with React. No job-market study was collected, so the team should not claim a hiring-market winner. On a resume, emphasize the delivered application, permissions, tested backend integration, and measured performance alongside the stack name.

## Phase 4 — Architecture decision

The accepted decision is documented separately in [ADR 0001 — Select SvelteKit for FreelanceHub](adr/0001-select-sveltekit.md). The team decision is accepted; the incomplete weighted/DX comparison remains explicitly incomplete. We selected a defensible trade-off, not a fabricated numerical winner.

## Measurement boundaries and sources

Next.js/SvelteKit measurements were collected October 30, 2026; Astro's were collected November 12. Each used the same authenticated freelancer overview and fixture, production builds, Node 24.15.0, Chromium 151, and Lighthouse 13.6.0. Each audit metric is the median of three simulated-mobile runs (412 × 823, 4× CPU slowdown); TTFB is the median of ten warm unthrottled localhost requests. Browser cache was cleared, authentication preserved, and Google Fonts blocked equally after external timeouts.

These are lab prototypes measured on different dates, not a randomized three-way experiment, real-user Core Web Vitals, or Render network results. LCP differences beyond the reported 1.54 seconds are too small here to support a practical speed ranking. Astro served CSS without compression while the earlier servers used different delivery settings. Its zero-JS result reflects native navigation/no hydration, so the implementations are not identical in client behavior. INP was unavailable. Only Astro's CSS hot reload was measured, so it cannot rank the three stacks.

Saved source scorecards are `bakeoff-evaluation/SCORECARDS.md` and `SCORECARD-3.md` in the local course workspace. Portable raw summaries are copied into this repository under [bakeoff evidence](bakeoff-evidence/); calculations can be reproduced from them. The Excel workbook is [FreelanceHub Bakeoff Comparison](FreelanceHub_Bakeoff_Comparison.xlsx).

To complete the remaining subjective comparison, enter the actual final weighted scores, hours, frustration, and readability ratings if they exist. Do not substitute Lighthouse Performance for the weighted score, blank fields with zero, or invented hours based on memory of AI generation.
