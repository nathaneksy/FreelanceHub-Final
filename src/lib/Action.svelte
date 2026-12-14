<script>
  import { page } from "$app/state";
  let {
    kind,
    id = "",
    project = "",
    children,
    class: className = "",
  } = $props();
  let query = $derived(
    new URLSearchParams(
      [...page.url.searchParams].filter(([key]) => !key.startsWith("/")),
    ),
  );
</script>

<form method="POST" action={"?/mutate&" + query} class={className}>
  <input type="hidden" name="kind" value={kind} /><input
    type="hidden"
    name="id"
    value={id}
  /><input type="hidden" name="project_id" value={project} />
<<<<<<< HEAD
  <fieldset aria-label="Saving unavailable until backend integration">
=======
  <fieldset
    disabled={!page.data.canWrite}
    aria-label={page.data.canWrite
      ? "Project action"
      : "Saving unavailable in demo"}
  >
>>>>>>> 97a7c3e48648902dc440468d367201fb4fa5bf38
    {@render children()}
  </fieldset>
</form>
