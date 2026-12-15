# Final demonstration guide

Suggested 6–8 minute walkthrough:

1. Explain the problem: freelancers and clients need shared context for deadlines, progress and communication. Show the homepage and responsive navigation.
2. As freelancer, add a client, generate an invitation, create a project, add a visible milestone and an internal task, and set progress.
3. In a separate client browser profile, link the invitation, open the project and show that the internal task and freelancer controls are absent. Send a message and show it in the freelancer view.
4. Demonstrate the extra proposal workflow: client brief, optional private wireframes, selected freelancer acceptance, linked project and client style guide.
5. Explain the optional advanced feature: RBAC is enforced in PostgreSQL RLS and server guards, not just hidden buttons. Show a passing permission test rejecting forged ownership.
6. Show an actual GitHub Actions run: source integrity, strict diagnostics, unit/database tests, production build and Playwright flows. Show Render deployment tied to the passing commit if the service is connected.
7. Show architecture/ADR documents and local Lighthouse evidence. State measurement limits and remaining hosted/manual checks accurately.

Discuss the merge-conflict outage and prevention, project-insert RLS visibility fix, Supabase URL/origin configuration, and the trade-off between isolated CI fixtures and hosted provider acceptance testing. Use fictional presentation accounts and avoid exposing environment values or real client data.

Before presenting: confirm the actual team roster in `TEAM.md`, rehearse with controlled accounts, warm the free hosted instance, and keep the live demo URL and GitHub repository ready. Submit URLs through the course portal yourself; no portal submission is automated here.
