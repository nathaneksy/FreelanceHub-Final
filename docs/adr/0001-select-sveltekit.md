# ADR 0001 — Select SvelteKit for FreelanceHub

**Project Name:** FreelanceHub  
**Decision Title:** Select SvelteKit and Svelte for the capstone web application  
**Status:** Accepted  
**Date:** 2026-11-21

## 1. Context

Our team needs an SSR framework for a shared freelancer/client application with projects, tasks, messages, authentication, and workspace-level permissions. We prototyped the same core workflows in Next.js/React, SvelteKit/Svelte, and Astro SSR. We need responsive delivery and a maintainable component/application model for continued team development. The team has selected SvelteKit; this record documents the supporting evidence and trade-offs. Database/identity providers remain separate decisions.

## 2. Decision

We will use SvelteKit with Svelte as FreelanceHub's primary full-stack web framework, keeping server-side backend integration in the same repository.

## 3. Rationale — recorded metrics

- **JavaScript delivery:** SvelteKit transferred **40.76 KiB**, versus Next.js's **134.75 KiB**—approximately **69.75% less** on the authenticated dashboard.
- **Blocking time:** SvelteKit's median TBT was **1.41 ms**, versus Next.js's **122 ms**, approximately **98.8% lower** in the lab audit.
- **Load speed:** SvelteKit's LCP was **1.54 seconds**, matching Next.js and Astro at the scorecards' reported precision. We retained a hydrated component application without a demonstrated LCP penalty in this test.

These are local production lab results, not field guarantees. The final weighted scores and personal velocity/DX ratings were not recorded, so this decision does not claim an overall numerical or developer-speed win.

## 4. Consequences and risks

We accept more client JavaScript than Astro's zero-JS prototype and the need to manage shared state carefully. Use request-scoped server data, context/local UI state, and performance checks as features grow. A comparatively narrower ecosystem is a qualitative risk: prefer official documentation, pinned minimal dependencies, and an early database/authentication compatibility spike. Provider integration must prove identity, session behavior, and workspace/client permissions before real data is used; the final starter is currently read-only. Recheck budgets on the deployed application, since the bakeoffs ran on different dates, blocked external fonts, and differed in navigation and response compression.

## 5. Alternatives considered

**Astro SSR** was the strongest resource alternative: **0 KiB JS**, **0 ms TBT**, and **1.54-second LCP**. We chose SvelteKit's consistent component/application model for planned interactive dashboards and shared state, accepting its additional JavaScript. This is an architectural trade-off, not evidence that Astro cannot implement those features. **Next.js/React** remains a credible ecosystem alternative, but our implementation shipped more JavaScript and had higher TBT without improving reported LCP. No velocity or frustration advantage is asserted for either alternative.

**Evidence:** [Post-mortem and method](../POST_MORTEM.md); [Next.js/SvelteKit raw summaries](../bakeoff-evidence/rounds-1-2.json); [Astro raw summary](../bakeoff-evidence/round-3.json).
