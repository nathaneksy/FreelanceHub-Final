<script lang="ts">
  import { page } from "$app/state";

  let isDemo = $derived(page.route.id === "/demo");
</script>

<main id="main-content" tabindex="-1" class="content">
  <span class="eyebrow">FREELANCEHUB</span>
  <h1>
    {page.status === 404
      ? isDemo
        ? "Project unavailable"
        : "Page unavailable"
      : "Something interrupted your work."}
  </h1>
  <p>
    {page.status === 404
      ? "This page does not exist or you do not have access."
      : "Your last change may not have been saved. Please try again."}
  </p>
  <a href={isDemo ? "/demo" : "/"} class="button">
    {isDemo ? "Back to demo" : "Back to homepage"}
  </a>
</main>
