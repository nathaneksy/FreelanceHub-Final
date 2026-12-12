<script>
  import { enhance } from "$app/forms";
  import {
    dashboardUrl,
    requestFieldLabels,
    requestFieldLimit,
    styleGuideFieldLabels,
  } from "../../lib/request-flow.js";

  let { data, form } = $props();
  let isClient = $derived(data.role === "client");

  function acceptRequest() {
    return ({ result, update }) =>
      update({
        refreshAll: result.type === "success" || result.status === 409,
      });
  }

  function saveStyleGuide() {
    return ({ update }) => update({ reset: false });
  }
</script>

<svelte:head>
  <title>Workspace | FreelanceHub</title>
</svelte:head>

<header>
  <a class="brand" href="/">FreelanceHub</a>
</header>

<main class="content">
  <h1>Workspace</h1>
  <p><a href="/projects">Open clients, projects, tasks and messages</a></p>
  <form method="POST" action="/logout">
    <button class="text-button">Sign out</button>
  </form>
  <section class="panel">
    <h2>{isClient ? "Client projects" : "Freelancer projects"}</h2>
    <p>
      {isClient
        ? "View your projects or request a freelancer."
        : "Projects you manage for your clients will appear here."}
    </p>
  </section>
  {#if form?.error && !form.styleGuideRequestId}
    <p class="alert" role="alert">{form.error}</p>
  {/if}
  {#if isClient}
    <section class="panel" id="requests" aria-labelledby="requests-heading">
      <h2 id="requests-heading">Freelancer requests</h2>
      <a href={dashboardUrl + "?view=projects#freelancer-request"}
        >Request a freelancer</a
      >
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
                  use:enhance={saveStyleGuide}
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
                    <button class="button" type="submit"
                      >Save style guide</button
                    >
                  </div>
                  {#if form?.styleGuideRequestId === request.id}
                    {#if form.error}
                      <p class="alert" role="alert">{form.error}</p>
                    {:else if form.styleGuideSaved}
                      <p role="status">Style guide saved.</p>
                    {/if}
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
              <form method="POST" action="?/accept" use:enhance={acceptRequest}>
                <input type="hidden" name="requestId" value={request.id} />
                <button type="submit">Accept request</button>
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
</style>
