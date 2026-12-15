<script lang="ts">
  import type { Proposal } from "../models.ts";
  import type { Snippet } from "svelte";
  import { requestFieldLabels } from "../request-flow.ts";

  let {
    proposal,
    initiallyOpen = false,
    children,
  }: {
    proposal: Proposal;
    initiallyOpen?: boolean;
    children?: Snippet;
  } = $props();
</script>

<details class="proposal" open={initiallyOpen}>
  <summary>
    <span class="proposal-title">{proposal.projectName}</span>
    <span class="proposal-status">
      {proposal.status === "accepted" ? "Accepted" : "Awaiting acceptance"}
    </span>
  </summary>
  <article class="proposal-content" aria-label={proposal.projectName}>
    {#if proposal.clientName}
      <p class="proposal-client">Client: {proposal.clientName}</p>
    {/if}

    {#each Object.entries(requestFieldLabels) as [key, label] (key)}
      {@const value = proposal.brief[key]}
      {#if value}
        <section>
          <h3>{label}</h3>
          <p class="proposal-text">{value}</p>
        </section>
      {/if}
    {/each}

    {#if proposal.wireframeImages?.length}
      <section>
        <h3>Wireframe images</h3>
        <ul class="wireframes">
          {#each proposal.wireframeImages as image (image.id)}
            <li>
              {#if image.url}
                <a href={image.url}>
                  <img src={image.url} alt="" />
                  <span>{image.name}</span>
                </a>
              {:else}
                <p>{image.name} (preview unavailable)</p>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if proposal.preferredFreelancerName}
      <section>
        <h3>Preferred freelancer</h3>
        <p>{proposal.preferredFreelancerName}</p>
      </section>
    {/if}

    {#if proposal.acceptedFreelancer}
      <section>
        <h3>Accepted by</h3>
        <p>{proposal.acceptedFreelancer.name}</p>
      </section>
    {/if}

    {#if children}
      <div class="proposal-actions">
        {@render children()}
      </div>
    {/if}
  </article>
</details>

<style>
  .proposal {
    --proposal-padding: clamp(1rem, 3vw, 2.25rem);
    min-width: 0;
    border: 1px solid var(--line);
    border-radius: 0.75rem;
    background: white;
    overflow-wrap: anywhere;
  }

  summary {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem var(--proposal-padding);
    list-style: none;
    min-height: 2.75rem;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary::before {
    content: "";
    flex: 0 0 0.45rem;
    height: 0.45rem;
    border-right: 2px solid currentColor;
    border-bottom: 2px solid currentColor;
    transform: rotate(-45deg);
  }

  .proposal[open] > summary::before {
    transform: rotate(45deg);
  }

  .proposal-title {
    flex: 1;
    min-width: 0;
    font-size: 1.125rem;
  }

  .proposal-status {
    color: var(--green);
    font-size: 0.75rem;
    text-align: right;
  }

  .proposal[open] > summary {
    padding-top: 1.25rem;
  }

  .proposal[open] .proposal-title {
    font-family: Georgia, serif;
    font-size: clamp(1.625rem, 4vw, 2.625rem);
    line-height: 1.15;
  }

  .proposal-content {
    padding: 0 var(--proposal-padding) var(--proposal-padding);
  }

  .proposal-content p {
    margin: 0;
    font-size: 1rem;
    line-height: 1.6;
  }

  .proposal-client {
    padding-bottom: 1rem;
    border-bottom: 2px solid var(--ink);
  }

  .proposal-text {
    white-space: pre-wrap;
  }

  section {
    margin-top: 1.5rem;
  }

  h3 {
    margin: 0 0 0.375rem;
    font-size: 1rem;
  }

  .wireframes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
    gap: 0.75rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .wireframes img {
    display: block;
    max-width: 100%;
    max-height: 22rem;
    margin-bottom: 0.375rem;
    border: 1px solid var(--line);
  }

  .proposal-actions {
    margin-top: 1.75rem;
    padding-top: 1rem;
    border-top: 1px solid var(--line);
  }
</style>
