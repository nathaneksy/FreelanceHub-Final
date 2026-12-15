<script>
  import { enhance } from "$app/forms";
  import {
    requestDraftUrl,
    requestFieldLabels,
    requestFieldLimit,
    styleGuideFieldLabels,
  } from "../../lib/request-flow.js";

  let { data, form } = $props();
  let isClient = $derived(data.role === "client");

  let acceptingId = $state(null);
  let savingGuideId = $state(null);
  let toastMessage = $state("");
  let toastTimer;

  function showToast(message) {
    toastMessage = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMessage = "";
    }, 4000);
  }

  function acceptRequest(requestId) {
    return () => {
      acceptingId = requestId;
      return async ({ result, update }) => {
        await update({
          refreshAll: result.type === "success" || result.status === 409,
        });
        acceptingId = null;
        if (result.type === "success") {
          showToast("Request accepted and added to active projects.");
        }
      };
    };
  }

  function saveStyleGuide(requestId) {
    return () => {
      savingGuideId = requestId;
      return async ({ result, update }) => {
        await update({ reset: false });
        savingGuideId = null;
        if (result.type === "success") {
          showToast("Style guide saved.");
        }
      };
    };
  }
</script>

<svelte:head>
  <title>Workspace | FreelanceHub</title>
</svelte:head>

<header class="workspace-header">
  <a class="brand" href="/">f<span>FreelanceHub</span></a>

  <div class="header-actions">
    <span class="role-badge">
      {data.user?.name || (isClient ? "Client" : "Freelancer")} · {isClient
        ? "Client"
        : "Freelancer"}
    </span>
    <form method="POST" action="/?/logout">
      <button type="submit" class="text-button">Sign out</button>
    </form>
  </div>
</header>

<main class="content">
  <h1>Workspace</h1>
  <section class="panel" aria-labelledby="projects-heading">
    <h2 id="projects-heading">
      {isClient ? "Client projects" : "Freelancer projects"}
    </h2>

    {#if data.projects?.length}
      <div class="project-list">
        {#each data.projects as project (project.id)}
          <article class="project-row">
            <div>
              <h3>
                <a href="/?project={project.id}{isClient ? '&role=client' : ''}">
                  {project.name}
                </a>
              </h3>
              {#if project.description}
                <p class="muted">{project.description}</p>
              {/if}
              <small class="muted">
                {project.client_name} · {project.progress}% complete
              </small>
            </div>
            <span class="badge">{project.status}</span>
          </article>
        {/each}
      </div>
    {:else}
      <p class="empty">
        {isClient
          ? "Projects your freelancer accepts will appear here."
          : "Accept a client request below to launch a project here."}
      </p>
    {/if}
  </section>
  {#if form?.error && !form.styleGuideRequestId}
    <p class="alert" role="alert">{form.error}</p>
  {/if}
  {#if toastMessage}
    <div class="toast-banner" role="status" aria-live="polite">
      <span>{toastMessage}</span>
      <button
        type="button"
        class="toast-close"
        aria-label="Dismiss notification"
        onclick={() => (toastMessage = "")}
      >
        ✕
      </button>
    </div>
  {/if}
  {#if isClient}
    <section class="panel" id="requests" aria-labelledby="requests-heading">
      <div class="section-header">
        <h2 id="requests-heading">Freelancer requests</h2>
        <a class="button" href={requestDraftUrl}>New brief +</a>
      </div>
      {#if data.requests?.length}
        {#each data.requests as request (request.id)}
          <article class="request-entry">
            <p class="request-status">
              {request.status === "accepted"
                ? "Accepted"
                : "Awaiting acceptance"}
            </p>
            <details>
              <summary>{request.brief.purpose}</summary>
              <dl>
                {#if request.acceptedFreelancer}
                  <dt>Accepted by</dt>
                  <dd>{request.acceptedFreelancer.name}</dd>
                {/if}
                {#if request.preferredFreelancer}
                  <dt>Preferred freelancer</dt>
                  <dd>{request.preferredFreelancer.name}</dd>
                {/if}
                {#each Object.entries(requestFieldLabels) as [key, label] (key)}
                  {#if key !== "purpose" && request.brief[key]}
                    <dt>{label}</dt>
                    <dd>{request.brief[key]}</dd>
                  {/if}
                {/each}
                {#if request.wireframeImages?.length}
                  <dt>Wireframe images</dt>
                  <dd>
                    <ul>
                      {#each request.wireframeImages as image (image.id)}
                        <li><a href={image.url}>{image.name}</a></li>
                      {/each}
                    </ul>
                  </dd>
                {/if}
              </dl>
            </details>
            {#if request.status === "accepted"}
              <details
                class="style-guide"
                open={form?.styleGuideRequestId === request.id}
              >
                <summary>Style guide</summary>
<form
                  class="request-form request-form-card"
                  method="POST"
                  action="?/saveStyleGuide"
                  use:enhance={saveStyleGuide(request.id)}
                >
                  <input type="hidden" name="requestId" value={request.id} />
                  <div class="request-fields">
                    {#each Object.entries(styleGuideFieldLabels) as [name, label] (name)}
                      {@const fieldId = `style-guide-${request.id}-${name}`}
                      <div class="request-field">
                        <label for={fieldId}>{label}</label>
                        <textarea
                          id={fieldId}
                          {name}
                          rows="3"
                          maxlength={requestFieldLimit}
                          value={request.styleGuide[name]}
                        ></textarea>
                      </div>
                    {/each}
                  </div>
                  <div class="request-actions">
                    <button
                      class="button"
                      type="submit"
                      disabled={savingGuideId === request.id}
                    >
                      {savingGuideId === request.id
                        ? "Saving..."
                        : "Save style guide"}
                    </button>
                  </div>
                  {#if form?.styleGuideRequestId === request.id && form.error}
                    <p class="alert" role="alert">{form.error}</p>
                  {/if}
                </form>
              </details>
            {/if}
          </article>
        {/each}
      {:else if data.requests}
        <p>Your submitted requests will appear here.</p>
      {:else}
        <p>Request history will be available once storage is connected.</p>
      {/if}
    </section>
  {:else}
    <section class="panel" id="requests" aria-labelledby="requests-heading">
      <h2 id="requests-heading">Client requests</h2>
      {#if form?.acceptedRequestId}
        <p role="status">Request accepted.</p>
      {/if}
      {#if data.requests?.length}
        {#each data.requests as request (request.id)}
          <article class="request-entry">
            <h3>{request.purpose}</h3>
            {#if request.audience}<p>{request.audience}</p>{/if}
            {#if request.status === "pending"}
              <form
                method="POST"
                action="?/accept"
                use:enhance={acceptRequest(request.id)}
              >
                <input type="hidden" name="requestId" value={request.id} />
                <button
                  class="button"
                  type="submit"
                  disabled={acceptingId === request.id}
                >
                  {acceptingId === request.id
                    ? "Accepting..."
                    : "Accept request"}
                </button>
              </form>
            {:else}
              <p class="request-status">Accepted</p>
            {/if}
          </article>
        {/each}
      {:else if data.requests}
        <p>No client requests are available right now.</p>
      {:else}
        <p>Client requests will be available once storage is connected.</p>
      {/if}
    </section>
  {/if}
</main>

<style>
  .workspace-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1rem 1.5rem;
    border-bottom: 1px solid var(--line);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .role-badge {
    font-size: 0.875rem;
    color: var(--muted);
    background: var(--surface, #f5f2eb);
    padding: 0.35rem 0.75rem;
    border-radius: 999px;
    border: 1px solid var(--line);
  }

  .section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 0.75rem;
  }

  .section-header h2 {
    margin: 0;
  }

  .request-entry {
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid var(--line);
  }

  .request-entry h3 {
    margin: 0 0 0.5rem;
    overflow-wrap: anywhere;
  }

  .request-status {
    margin: 0;
    color: var(--green);
    font-weight: 700;
  }

  .style-guide {
    margin-top: 0.5rem;
  }

  .style-guide > summary {
    min-height: 2.75rem;
    padding-block: 0.625rem;
    font-size: 0.9375rem;
    line-height: 1.5;
  }

  .style-guide > summary:focus-visible {
    outline-color: currentColor;
  }

  .style-guide .request-fields {
    margin-block-start: 0;
  }

  summary,
  dd {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  dt {
    margin-top: 0.75rem;
    font-weight: 700;
  }

  dd {
    margin: 0.25rem 0 0;
  }

  .project-list {
    display: grid;
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .project-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.875rem 1rem;
    border: 1px solid var(--line);
    border-radius: 8px;
  }

  .project-row h3 {
    margin: 0 0 0.25rem;
  }

  .project-row p {
    margin: 0 0 0.35rem;
  }
  .toast-banner {
    position: fixed;
    bottom: 1.5rem;
    right: 1.5rem;
    z-index: 50;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    background: var(--green, #1f5c3d);
    color: #fff;
    border-radius: 8px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
    font-size: 0.9375rem;
    font-weight: 500;
  }

  .toast-close {
    background: transparent;
    border: none;
    color: inherit;
    cursor: pointer;
    padding: 0.15rem 0.35rem;
    font-size: 0.875rem;
    line-height: 1;
    opacity: 0.85;
  }

  .toast-close:hover {
    opacity: 1;
  }

  button:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
</style>