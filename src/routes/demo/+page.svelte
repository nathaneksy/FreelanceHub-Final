<script>
  import WorkspaceDashboard from "../../lib/views/WorkspaceDashboard.svelte";

  let { data, form } = $props();
</script>

<svelte:head>
  <title>Workspace Demo | FreelanceHub</title>
</svelte:head>

<WorkspaceDashboard {data} {form} />
