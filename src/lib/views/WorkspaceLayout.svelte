<script lang="ts">
  import type { LayoutProps } from "../models.ts";
  import { page } from "$app/state";
  import { dashboardUrl } from "../request-flow.ts";

  let {
    name,
    owner,
    view,
    projectOpen = false,
    isPreview = false,
    activeProjectCount = null,
    children,
  }: LayoutProps = $props();

  let accountMenu = $state<HTMLDetailsElement>();
  let accountToggle = $state<HTMLElement>();

  let initial = $derived(name?.slice(0, 1).toUpperCase());
  let dashboardPath = $derived(isPreview ? page.url.pathname : dashboardUrl);
  let links = $derived([
    ["overview", "Overview"],
    ["projects", "Projects"],
    ...(owner ? [["clients", "Clients"]] : []),
    ["settings", "Settings"],
  ]);

  function closeOutside(event: PointerEvent) {
    if (
      accountMenu?.open &&
      event.target instanceof Node &&
      !accountMenu.contains(event.target)
    ) {
      accountMenu.open = false;
    }
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape" && accountMenu?.open) {
      accountToggle?.focus();
      accountMenu.open = false;
    }
  }
</script>

<svelte:window onpointerdown={closeOutside} onkeydown={closeOnEscape} />

<div class="workspace">
  <aside>
    <a href="/" class="brand"
      >f<span>FreelanceHub<small>ROOM TO DO YOUR BEST WORK</small></span></a
    ><span class="nav-label">WORKSPACE</span>
    <nav>
      {#each links as [key, label]}<a
          class:active={!projectOpen && view === key}
          href={dashboardPath +
            "?view=" +
            key +
            (isPreview && !owner ? "&role=client" : "")}
          >{label}{#if key === "projects" && activeProjectCount !== null}<b
              >{activeProjectCount}</b
            >{/if}</a
        >{/each}
      {#if !isPreview}
        <a href="/workspace" class:active={view === "requests"}>Proposals</a>
      {/if}
    </nav>
    <div class="sidebar-note">
      <span>✳</span><strong>Good things take focus.</strong>
      <p>Keep your work moving, one small step at a time.</p>
    </div>
    <div class="account">
      <span class="avatar" aria-hidden="true">{initial}</span>
      <div>
        <strong>{name}</strong><small
          >{owner ? "Freelancer workspace" : "Client workspace"}</small
        >
      </div>
    </div>
    {#if isPreview}
      <form method="GET" action="/login">
        <button class="text-button">Accounts ↗</button>
      </form>
    {/if}
  </aside>
  <div class="main">
    <header>
      <span
        >Workspace <span class="muted"
          >/ {projectOpen
            ? "Projects"
            : view === "requests"
              ? "Proposals"
              : view[0].toUpperCase() + view.slice(1)}</span
        ></span
      >
      {#if isPreview}
        <span class="header-right">
          <i class="dot"></i>{owner
            ? "Independent, together"
            : "Your client portal"}
          <span class="avatar small" aria-hidden="true">{initial}</span>
        </span>
      {:else}
        <details class="account-menu" bind:this={accountMenu}>
          <summary
            bind:this={accountToggle}
            aria-label={"Account options for " + name}
          >
            <strong class="header-name">{name}</strong>
            <span class="avatar small" aria-hidden="true">{initial}</span>
          </summary>
          <form method="POST" action="/logout">
            <button type="submit" formaction="/logout?intent=switch-account">
              Switch accounts
            </button>
            <button type="submit">Sign out</button>
          </form>
        </details>
      {/if}
    </header>
    <main id="main-content" tabindex="-1" class="content">
      {@render children()}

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

  header {
    gap: 0.75rem;
  }

  .header-right,
  .account-menu {
    min-width: 0;
  }

  .account-menu {
    position: relative;
  }

  .account-menu summary {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    gap: 0.5rem;
    padding: 0;
    list-style: none;
  }

  .account-menu summary::-webkit-details-marker {
    display: none;
  }

  .account-menu summary::after {
    content: "";
    flex: 0 0 0.375rem;
    height: 0.375rem;
    margin-inline: 0.125rem;
    border-right: 2px solid currentColor;
    border-bottom: 2px solid currentColor;
    transform: translateY(-2px) rotate(45deg);
  }

  .account-menu form {
    position: absolute;
    z-index: 2;
    inset-inline-end: 0;
    top: calc(100% + 0.375rem);
    min-width: 10rem;
    margin: 0;
    padding: 0.25rem;
    border: 1px solid var(--line);
    border-radius: 0.5rem;
    background: white;
    box-shadow: 0 0.375rem 1.5rem rgb(38 62 55 / 12%);
  }

  .account-menu button {
    justify-content: start;
    width: 100%;
    min-height: 2.75rem;
    padding: 0.5rem 0.75rem;
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 0.875rem;
  }

  .account-menu button:hover {
    background: var(--paper);
  }

  .header-name {
    color: var(--ink);
    font-size: 0.875rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .header-name + .avatar {
    flex-shrink: 0;
    margin-left: 0;
    font-size: 0.75rem;
  }

  @media (max-width: 760px) {
    nav {
      flex-wrap: wrap;
    }
  }
</style>
