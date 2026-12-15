<script lang="ts">
  import WorkspaceDashboard from "../../lib/views/WorkspaceDashboard.svelte";

  let {
    data,
    form,
  }: {
    data: Awaited<ReturnType<typeof import("./+page.server.ts").load>>;
    form?: import("../../lib/models.ts").FormFeedback | null;
  } = $props();
</script>

<svelte:head>
  <title>Workspace Demo | FreelanceHub</title>
</svelte:head>

<WorkspaceDashboard {data} {form} />
