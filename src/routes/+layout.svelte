<script lang="ts">
  import "../app.css";
  let { children }: { children: import("svelte").Snippet } = $props();
</script>

<svelte:head
  ><title>FreelanceHub | Team Workspace</title><meta
    name="description"
    content="A shared home for your clients, project plans, and progress. Built with SvelteKit."
  /></svelte:head
>
<a class="skip-link" href="#main-content">Skip to main content</a>
{@render children()}
