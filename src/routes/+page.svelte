<script lang="ts">
  import FreelancerRequest from "../lib/FreelancerRequest.svelte";
  import { dashboardUrl } from "../lib/request-flow.ts";

  let {
    data,
    form,
  }: {
    data: Awaited<ReturnType<typeof import("./+page.server.ts").load>>;
    form?: import("../lib/models.ts").FormFeedback | null;
  } = $props();
</script>

<svelte:head>
  <title>FreelanceHub | A shared workspace for freelance projects</title>
</svelte:head>

<header class="home-header">
  <a class="brand" href="/">
    <span class="brand-mark" aria-hidden="true">f</span>
    <span>FreelanceHub</span>
  </a>
  {#if data.userName}
    <span class="account-name">{data.userName}</span>
  {/if}
</header>

<main id="main-content" tabindex="-1" class="home">
  <section class="intro" aria-labelledby="intro-heading">
    <h1 id="intro-heading">Work together from kickoff to delivery.</h1>
    <p>
      FreelanceHub gives clients and freelance developers one workspace for
      project tasks, progress, and conversations.
    </p>
    <div class="home-actions">
      {#if data.signedIn}
        <a class="button" href={dashboardUrl}>Go to dashboard</a>
      {:else}
        <a class="button" href="/register">Create an account</a>
        <a class="button secondary" href="/login">Log in</a>
      {/if}
      <a class="demo-link" href="/demo">View demo</a>
    </div>
  </section>

  <div class="roles">
    <section>
      <h2>For clients</h2>
      <p>
        Follow project progress, review shared tasks, and discuss updates with
        your developer.
      </p>
      <a class="request-link" href="#freelancer-request">Request a freelancer</a
      >
    </section>
    <section>
      <h2>For developers</h2>
      <p>
        Organize clients and projects, manage tasks and deadlines, and share
        updates with clients.
      </p>
    </section>
  </div>

  <FreelancerRequest
    signedIn={data.signedIn}
    submissionId={data.submissionId}
    freelancers={data.freelancers}
    result={form}
  />
</main>

<style>
  .home-header {
    height: auto;
    gap: 1rem;
    padding: 1.125rem max(1rem, calc((100% - 70rem) / 2));
  }

  .account-name {
    color: var(--ink);
    font-size: 1rem;
    font-weight: 700;
    text-align: right;
    overflow-wrap: anywhere;
  }

  .brand-mark {
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.5rem;
    background: var(--green);
    color: white;
    font-size: 1.5rem;
    letter-spacing: 0;
  }

  .home {
    width: min(70rem, calc(100% - 2rem));
    margin-inline: auto;
    padding-block: clamp(1rem, 4vw, 3.5rem) 3rem;
  }

  .intro {
    padding: clamp(1.25rem, 6vw, 4.5rem);
    border-radius: 1.25rem;
    background: #d9e1ca;
  }

  h1 {
    max-width: 13ch;
    margin: 0;
    font-size: clamp(2.125rem, 6vw, 4.5rem);
    line-height: 1.08;
  }

  p {
    margin: 0;
    color: #42564c;
    font-size: 1rem;
  }

  .intro p {
    max-width: 48ch;
    margin-block: 1.25rem 1.75rem;
    font-size: clamp(1rem, 2vw, 1.25rem);
  }

  .home-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .home-actions a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 2.75rem;
    padding: 0.625rem 1rem;
    font-size: 1rem;
    font-weight: 700;
  }

  .secondary {
    border: 1px solid var(--green);
    background: transparent;
    color: var(--green);
  }

  .secondary:hover {
    background: #dce8cf;
  }

  .demo-link {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .roles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    margin-top: 1rem;
  }

  .roles section {
    padding: clamp(1.25rem, 3vw, 2rem);
    border: 1px solid var(--line);
    border-radius: 1rem;
    background: white;
  }

  .roles h2 {
    margin-bottom: 0.5rem;
    font-size: 1.25rem;
  }

  .roles p {
    max-width: 44ch;
  }

  .request-link {
    display: inline-block;
    margin-top: 0.75rem;
    font-size: 1rem;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  @media (max-width: 36rem) {
    .roles {
      grid-template-columns: 1fr;
    }
  }
</style>
