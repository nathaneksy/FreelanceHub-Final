<script lang="ts">
  import type { WorkspaceProps } from "../models.ts";
  import WorkspaceLayout from "./WorkspaceLayout.svelte";
  import ProjectDetails from "./ProjectDetails.svelte";
  import ClientsView from "./ClientsView.svelte";
  import ProfileView from "./ProfileView.svelte";
  import DashboardView from "./DashboardView.svelte";

  let { data, form }: WorkspaceProps = $props();
  let activeProjectCount = $derived(
    data.projects.filter(
      (project) => !project.archived && !project.client_archived,
    ).length,
  );
</script>

<WorkspaceLayout
  name={data.user.name}
  owner={data.owner}
  view={data.view}
  projectOpen={Boolean(data.project)}
  isPreview={data.isPreview}
  {activeProjectCount}
>
  {#if data.isPreview}
    <section class="preview-notice" aria-label="Read-only preview">
      <strong>Read-only team preview</strong>
      <p>
        Fictional sample data. Accounts and saving are unavailable until the
        backend is connected.
      </p>
      <a href={data.owner ? "/demo?role=client" : "/demo"}
        >{data.owner ? "Preview as client" : "Preview as freelancer"}</a
      >
    </section>
  {/if}
  {#if form?.error && !data.requestForm}
    <p role="alert" class="alert">{form.error}</p>
  {/if}
  {#if data.project}
    <ProjectDetails {data} />
  {:else if data.view === "clients" && data.owner}
    <ClientsView {data} {form} />
  {:else if data.view === "settings"}
    <ProfileView {data} />
  {:else}
    <DashboardView {data} {form} />
  {/if}
</WorkspaceLayout>
