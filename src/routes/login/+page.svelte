<script lang="ts">
  import {
    requestAccountUrl,
    requestDraftUrl,
  } from "../../lib/request-flow.ts";

  let {
    data,
    form,
  }: {
    data: Awaited<ReturnType<typeof import("./+page.server.ts").load>>;
    form?: import("../../lib/models.ts").FormFeedback | null;
  } = $props();
</script>

<main id="main-content" tabindex="-1" class="auth">
  <section class="auth-story">
    <a class="brand" href="/">f<span>FreelanceHub</span></a><span
      class="eyebrow">A SHARED HOME FOR GOOD WORK</span
    >
    <h1>Build the next<br />chapter together.</h1>
    <p>Clients, projects, and conversations in one calm workspace.</p>
  </section>
  <section class="auth-form">
    {#if data.accountsAvailable}
      <h2>Log in</h2>
      {#if data.emailLinkFailed}
        <p role="alert" class="alert">
          That email link could not be verified. Request a new link and open it
          in the same browser.
        </p>
      {/if}
      {#if form?.error}<p role="alert" class="alert">{form.error}</p>{/if}
      <form method="POST">
        <label
          >Email <input
            type="email"
            name="email"
            autocomplete="email"
            maxlength="254"
            required
          /></label
        >
        <label
          >Password <input
            type="password"
            name="password"
            autocomplete="current-password"
            maxlength="1024"
            required
          /></label
        >
        <button type="submit">Log in</button>
      </form>
      <p><a href="/forgot-password">Forgot Password</a></p>
      <p>
        <a
          href={data.returningToRequest
            ? requestAccountUrl("/register")
            : "/register"}>Create an account</a
        >
      </p>
    {:else}
      <span class="eyebrow">TEAM DEVELOPMENT PREVIEW</span>
      <h2>Accounts are coming next.</h2>
      <p>{data.message}</p>
      {#if form?.error}<p role="alert" class="alert">{form.error}</p>{/if}
      <p>
        This preview contains fictional information. It does not create accounts
        or save changes.
      </p>
      <a class="button" href="/demo">Preview freelancer workspace</a>
      <p><a href="/demo?role=client">Preview client workspace</a></p>
    {/if}
    {#if data.returningToRequest}
      <p><a href={requestDraftUrl}>Back to your request draft</a></p>
    {/if}
  </section>
</main>
