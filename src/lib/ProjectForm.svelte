<script lang="ts">
  import type { Client, Project } from "./models.ts";
  import Action from "./Action.svelte";
  import Field from "./Field.svelte";
  let { clients = [], p = {} }: { clients?: Client[]; p?: Partial<Project> } =
    $props();
  const statuses = ["Planning", "In progress", "In review", "Completed"];
</script>

<Action kind={p.id ? "project-edit" : "project"} id={p.id}>
  <div class="form-grid">
    {#if !p.id}
      <Field label="Project name" name="name" required />
      <label>
        Client
        <select
          aria-label="Client"
          name="client_id"
          value={clients.find((c) => !c.archived)?.id}
        >
          {#each clients.filter((c) => !c.archived) as c}
            <option value={c.id}>{c.name}</option>
          {/each}
        </select>
      </label>
    {/if}
    <Field label="Deadline" name="deadline" type="date" value={p.deadline} />
    <label
      >Status<select
        aria-label="Status"
        name="status"
        value={p.status || "Planning"}
        >{#each statuses as status}<option>{status}</option>{/each}</select
      ></label
    >
    <label
      >Progress (%)<input
        name="progress"
        type="number"
        min="0"
        max="100"
        value={p.progress || 0}
        required
      /></label
    >
  </div>
  {#if !p.id}
    <label>
      Description
      <textarea name="description" maxlength="2000"></textarea>
    </label>
  {/if}
  <button>Save project ↗</button>
</Action>
