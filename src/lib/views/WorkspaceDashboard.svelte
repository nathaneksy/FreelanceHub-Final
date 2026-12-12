<script>
  import { page } from "$app/state";
  import ProjectDetails from "./ProjectDetails.svelte";
  import ClientsView from "./ClientsView.svelte";
  import ProfileView from "./ProfileView.svelte";
  import DashboardView from "./DashboardView.svelte";
  let { data, form } = $props();
  let u = $derived(data.user),
    owner = $derived(data.owner),
    view = $derived(data.view),
    p = $derived(data.project),
    isPreview = $derived(data.isPreview);
  let active = $derived(
    data.projects.filter((p) => !p.archived && !p.client_archived),
  );
  let links = $derived([
    ["overview", "Overview"],
    ["projects", "Projects"],
    ...(owner ? [["clients", "Clients"]] : []),
    ["settings", "Settings"],
  ]);
</script>

<div class="workspace">
  <aside>
    <a href="/" class="brand"
      >f<span>FreelanceHub<small>ROOM TO DO YOUR BEST WORK</small></span></a
    ><span class="nav-label">WORKSPACE</span>
    <nav>
      {#each links as [key, label]}<a
          class:active={!p && view === key}
          href={page.url.pathname +
            "?view=" +
            key +
            (isPreview && !owner ? "&role=client" : "")}
          >{label}{#if key === "projects"}<b>{active.length}</b>{/if}</a
        >{/each}
      {#if !isPreview}<a href="/workspace">Requests</a>{/if}
    </nav>
    <div class="sidebar-note">
      <span>✳</span><strong>Good things take focus.</strong>
      <p>Keep your work moving, one small step at a time.</p>
    </div>
    <div class="account">
      <span class="avatar">{u.name[0].toUpperCase()}</span>
      <div>
        <strong>{u.name}</strong><small
          >{owner ? "Freelancer workspace" : "Client workspace"}</small
        >
      </div>
    </div>
    {#if isPreview}
      <form method="GET" action="/login">
        <button class="text-button">Accounts ↗</button>
      </form>
    {:else}
      <form method="POST" action="/logout">
        <button class="text-button">Sign out</button>
      </form>
    {/if}
  </aside>
  <div class="main">
    <header>
      <span
        >Workspace <span class="muted"
          >/ {p ? "Projects" : view[0].toUpperCase() + view.slice(1)}</span
        ></span
      ><span class="header-right"
        ><i class="dot"></i>{owner
          ? "Independent, together"
          : "Your client portal"}<span class="avatar small"
          >{u.name[0].toUpperCase()}</span
        ></span
      >
    </header>
    <main class="content">
      {#if isPreview}
        <section class="preview-notice" aria-label="Read-only preview">
          <strong>Read-only team preview</strong>
          <p>
            Fictional sample data. Accounts and saving are unavailable until the
            backend is connected.
          </p>
          <a href={owner ? "/demo?role=client" : "/demo"}
            >{owner ? "Preview as client" : "Preview as freelancer"}</a
          >
        </section>
      {/if}
      {#if form?.error && !data.requestForm}
        <p role="alert" class="alert">{form.error}</p>
      {/if}
      {#if p}<ProjectDetails
          {data}
        />{:else if view === "clients" && owner}<ClientsView
          {data}
          {form}
        />{:else if view === "settings"}<ProfileView
          {data}
        />{:else}<DashboardView {data} {form} />{/if}

      <footer>
        FreelanceHub<span>A little more organized. A lot more possible.</span
        ><small>{isPreview ? "TEAM PREVIEW" : "PROJECT WORKSPACE"}</small>
      </footer>
    </main>
  </div>
</div>

<style>
  .account {
    overflow-wrap: anywhere;
  }

  @media (max-width: 760px) {
    nav {
      flex-wrap: wrap;
    }
  }
</style>
