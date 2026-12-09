<script>
  import {
    requestAccountUrl,
    requestDraftUrl,
  } from "../../lib/request-flow.js";

  let { data, form } = $props();
</script>

<svelte:head>
  <title>Create an account | FreelanceHub</title>
</svelte:head>

<main class="auth">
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
        Confirm your account, then log in from this tab to continue your
        request.
      </p>
    {:else}
      <h2>Your account details</h2>
      {#if form?.error}<p class="alert" role="alert">{form.error}</p>{/if}
      <form method="POST">
        <label
          >Account type<select name="role"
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
            autocomplete="name"
            maxlength="100"
            required
          /></label
        >
        <label
          >Email <input
            name="email"
            type="email"
            autocomplete="email"
            maxlength="254"
            required
          /></label
        >
        <label
          >Password <input
            name="password"
            type="password"
            autocomplete="new-password"
            minlength="8"
            maxlength="1024"
            required
          /></label
        >
        <button type="submit">Create an account</button>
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
