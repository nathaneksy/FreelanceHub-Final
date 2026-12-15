<script lang="ts">
  let {
    data,
    form,
  }: {
    data: Awaited<ReturnType<typeof import("./+page.server.ts").load>>;
    form?: import("../../lib/models.ts").FormFeedback | null;
  } = $props();
</script>

<svelte:head>
  <title>Forgot Password | FreelanceHub</title>
</svelte:head>

<main id="main-content" tabindex="-1" class="auth">
  <section class="auth-story">
    <a class="brand" href="/">f<span>FreelanceHub</span></a>
    <h1>Reset your password</h1>
  </section>
  <section class="auth-form">
    {#if form?.submitted}
      <h2>Check your email</h2>
      <p role="status">
        If this address is registered, you’ll receive a reset link. Open it in
        the same browser you used to request it.
      </p>
    {:else if data.accountsAvailable}
      <h2>Request a reset link</h2>
      {#if form?.error}<p role="alert" class="alert">{form.error}</p>{/if}
      <form method="POST">
        <label>
          Account email
          <input
            type="email"
            name="email"
            autocomplete="email"
            maxlength="254"
            required
          />
        </label>
        <button type="submit">Send reset link</button>
      </form>
    {:else}
      <p>Password recovery is currently unavailable.</p>
    {/if}
    <p><a href="/login">Back to sign in</a></p>
  </section>
</main>
