<script lang="ts">
  import { dashboardUrl } from "../../lib/request-flow.ts";

  let {
    data,
    form,
  }: {
    data: Awaited<ReturnType<typeof import("./+page.server.ts").load>>;
    form?: import("../../lib/models.ts").FormFeedback | null;
  } = $props();
</script>

<svelte:head>
  <title>Reset Password | FreelanceHub</title>
</svelte:head>

<main id="main-content" tabindex="-1" class="auth">
  <section class="auth-story">
    <a class="brand" href="/">f<span>FreelanceHub</span></a>
    <h1>Reset your password</h1>
  </section>
  <section class="auth-form">
    {#if form?.updated}
      <h2>Password updated</h2>
      <a class="button" href={dashboardUrl}>Go to dashboard</a>
    {:else if data.canReset && !form?.expired}
      <h2>Choose a new password</h2>
      {#if form?.error}<p role="alert" class="alert">{form.error}</p>{/if}
      <form method="POST">
        <label>
          New password
          <input
            type="password"
            name="password"
            autocomplete="new-password"
            minlength="8"
            maxlength="1024"
            required
          />
        </label>
        <label>
          Confirm new password
          <input
            type="password"
            name="confirmPassword"
            autocomplete="new-password"
            minlength="8"
            maxlength="1024"
            required
          />
        </label>
        <button type="submit">Update password</button>
      </form>
    {:else}
      <h2>Request a new reset link</h2>
      <p>Your reset session is invalid or has expired.</p>
      <a class="button" href="/forgot-password">Forgot Password</a>
    {/if}
  </section>
</main>
