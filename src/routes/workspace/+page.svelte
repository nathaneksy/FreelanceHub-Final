<script lang="ts">
  import { enhance } from "$app/forms";
  import ProjectProposal from "../../lib/views/ProjectProposal.svelte";
  import WorkspaceLayout from "../../lib/views/WorkspaceLayout.svelte";
  import {
    dashboardUrl,
    requestFieldLimit,
    styleGuideFieldLabels,
  } from "../../lib/request-flow.ts";

  let {
    data,
    form,
  }: {
    data: Awaited<ReturnType<typeof import("./+page.server.ts").load>>;
    form?: import("../../lib/models.ts").FormFeedback | null;
  } = $props();
  let isClient = $derived(data.role === "client");

  const acceptRequest: NonNullable<Parameters<typeof enhance>[1]> = () => {
    return ({ result, update }) =>
      update({
        refreshAll:
          result.type === "success" ||
          ("status" in result && result.status === 409),
      });
  };

  const saveStyleGuide: NonNullable<Parameters<typeof enhance>[1]> = () => {
    return ({ update }) => update({ reset: false });
  };
</script>

<svelte:head>
  <title>Workspace | FreelanceHub</title>
</svelte:head>

<WorkspaceLayout name={data.userName} owner={!isClient} view="requests">
  <h1>Proposals</h1>
  {#if form?.error && !form.styleGuideRequestId}
    <p class="alert" role="alert">{form.error}</p>
  {/if}
  {#if isClient}
    <p>
      <a href={dashboardUrl + "?view=projects#freelancer-request"}
        >Create New Project Proposal</a
      >
    </p>
  {/if}
  <section
    class="proposals"
    id="requests"
    aria-label={isClient ? "Project proposals" : "Client proposals"}
  >
    {#if data.detailsAvailable === false}
      <p class="alert" role="status">
        Showing proposal summaries. Full proposal details are available after
        the database is updated.
      </p>
    {/if}
    {#if form?.acceptedRequestId}
      <p role="status">Proposal accepted.</p>
    {/if}
    {#if data.requests?.length}
      {#each data.requests as request (request.id)}
        {#snippet proposalActions()}
          {#if isClient}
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
                        value={"styleGuide" in request
                          ? request.styleGuide?.[name]
                          : ""}
                      ></textarea>
                    </div>
                  {/each}
                </div>
                <div class="request-actions">
                  <button class="button" type="submit">Save style guide</button>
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
          {:else}
            <form method="POST" action="?/accept" use:enhance={acceptRequest}>
              <input type="hidden" name="requestId" value={request.id} />
              <button type="submit">Accept proposal</button>
            </form>
          {/if}
        {/snippet}

        <ProjectProposal
          proposal={request}
          initiallyOpen={form?.styleGuideRequestId === request.id ||
            form?.acceptedRequestId === request.id}
          children={(
            isClient
              ? request.status === "accepted"
              : request.status === "pending"
          )
            ? proposalActions
            : undefined}
        />
      {/each}
    {:else if data.requests}
      <p>
        {isClient
          ? "Your submitted proposals will appear here."
          : "No client proposals are available right now."}
      </p>
    {:else}
      <p>
        {isClient
          ? "Proposal history will be available once storage is connected."
          : "Client proposals will be available once storage is connected."}
      </p>
    {/if}
  </section>
</WorkspaceLayout>

<style>
  .proposals {
    display: grid;
    gap: 0.75rem;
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
</style>
