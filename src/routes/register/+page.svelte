<script lang="ts">
  import { enhance } from "$app/forms";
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
  let submitting = $state(false);
</script>

<svelte:head>
  <title>Create an account | FreelanceHub</title>
</svelte:head>

<main id="main-content" tabindex="-1" class="auth">
  <section class="auth-story">
    <a class="brand" href="/">f<span>FreelanceHub</span></a>
    <h1>Create an account</h1>
  </section>
  <section class="auth-form">
    {#if !data.accountsAvailable}
      <h2>Registration is coming next.</h2>
      <p>
        Client accounts will be available when FreelanceHub connects its account
        service.
      </p>
    {:else if form?.confirmationRequired}
      <h2>Check your email</h2>
      <p>
        Confirm your account using the link in your email, then log in from this
        tab to continue to your workspace or saved request.
      </p>
    {:else}
      <h2>Your account details</h2>
      {#if form?.error}<p class="alert" role="alert">{form.error}</p>{/if}
      <form
        method="POST"
        aria-busy={submitting}
        use:enhance={() => {
          submitting = true;
          return async ({ update }) => {
            try {
              await update({ reset: false });
            } finally {
              submitting = false;
            }
          };
        }}
      >
        <label
          >Account type<select
            name="role"
            value={form?.values?.role ?? "client"}
            ><option value="client"
              >Client — request and follow project work</option
            ><option value="freelancer"
              >Freelancer — manage a separate workspace</option
            ></select
          ></label
        >
        <p>
          Freelancer names appear in the public freelancer selection list. Your
          role cannot be changed through profile settings.
        </p>
        <label
          >Name <input
            name="name"
            value={form?.values?.name ?? ""}
            aria-invalid={form?.errors?.name ? "true" : undefined}
            aria-describedby={form?.errors?.name ? "name-error" : undefined}
            autocomplete="name"
            maxlength="100"
            required
          /></label
        >
        {#if form?.errors?.name}<p id="name-error" class="field-error">
            {form.errors.name}
          </p>{/if}
        <label
          >Email <input
            name="email"
            value={form?.values?.email ?? ""}
            aria-invalid={form?.errors?.email ? "true" : undefined}
            aria-describedby={form?.errors?.email ? "email-error" : undefined}
            type="email"
            autocomplete="email"
            maxlength="254"
            required
          /></label
        >
        {#if form?.errors?.email}<p id="email-error" class="field-error">
            {form.errors.email}
          </p>{/if}
        <label
          >Password <input
            name="password"
            aria-invalid={form?.errors?.password ? "true" : undefined}
            aria-describedby="password-help password-error"
            type="password"
            autocomplete="new-password"
            minlength="8"
            maxlength="1024"
            required
          /></label
        >
        <p id="password-help">Use at least 8 characters.</p>
        <p id="password-error" class="field-error">
          {form?.errors?.password ?? ""}
        </p>
        <button type="submit" disabled={submitting}
          >{submitting ? "Creating account…" : "Create an account"}</button
        >
      </form>
    {/if}
    <p>
      <a href={data.returningToRequest ? requestAccountUrl("/login") : "/login"}
        >Log in</a
      >
    </p>
    {#if data.returningToRequest}
      <p><a href={requestDraftUrl}>Back to your request draft</a></p>
    {/if}
  </section>
</main>

<style>
  .field-error {
    color: #a12622;
    margin-top: -0.5rem;
  }
  #password-help {
    font-size: 0.875rem;
  }
</style>
