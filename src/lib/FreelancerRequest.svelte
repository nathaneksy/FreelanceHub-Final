<script>
  import { enhance } from "$app/forms";
  import { onMount, tick, untrack } from "svelte";
  import {
    projectNameLimit,
    requestAccountUrl,
    requestFieldLabels,
    requestFieldLimit,
    requestSubmittedUrl,
    requiredRequestFields,
    requiredProjectFields,
    wireframeImageError,
    wireframeImageField,
    wireframeImageLimit,
    wireframeImageSize,
    wireframeImageTypes,
  } from "./request-flow.js";

  let {
    signedIn,
    submissionId,
    freelancers,
    result,
    action = "?/request",
    dashboard = false,
    accountId = "",
  } = $props();

  const draftKey = $derived(
    dashboard
      ? `freelancehub:project-request:${accountId}`
      : "freelancehub:freelancer-request",
  );
  const freelancerOptions = $derived(
    dashboard
      ? freelancers.toSorted((a, b) =>
          a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
        )
      : freelancers,
  );
  const requiredFields = $derived(
    dashboard ? requiredProjectFields : requiredRequestFields,
  );
  const fields = $derived([
    {
      name: "purpose",
      hint: "What should the site accomplish? How will you know it succeeded?",
    },
    ...(dashboard
      ? [
          {
            name: "scope",
            hint: "Describe what is included and the features you must have.",
          },
          {
            name: "budgetRange",
            hint: "Include a currency and range, or say if you need an estimate.",
          },
          {
            name: "timeline",
            hint: "When should work start and finish? Include any fixed deadlines.",
          },
          {
            name: "referenceLinks",
            hint: "Optional: up to 10 HTTP or HTTPS links, one per line.",
          },
        ]
      : []),
    {
      name: "audience",
      hint: "Who is the site for, and what do they need from it?",
    },
    {
      name: "personas",
      hint: "Describe typical visitors and what they need to do.",
    },
    {
      name: "sitemap",
      hint: "List the main pages or share a link to a site map.",
    },
  ]);

  let draft = $state(untrack(() => ({ ...result?.values })));
  let draftId = $state(untrack(() => result?.values?.submissionId || ""));
  let notesOpen = $state(false);
  let preferredFreelancerId = $state(
    untrack(() => result?.values?.preferredFreelancerId || ""),
  );
  let imageInput = $state();
  let images = $state([]);
  let imageError = $state("");
  let draftWarning = $state("");
  let submitting = $state(false);
  let restored = $state(false);
  let promptOpen = $state(false);
  let promptHeading = $state();

  onMount(() => {
    if (result?.values) {
      notesOpen = Boolean(draft.wireframes);
      return;
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey) ?? "{}");
      for (const name of Object.keys(requestFieldLabels)) {
        if (typeof saved?.[name] === "string") {
          draft[name] = saved[name];
          restored ||= Boolean(saved[name].trim());
        }
      }
      if (dashboard && typeof saved?.projectName === "string") {
        draft.projectName = saved.projectName;
        restored ||= Boolean(saved.projectName.trim());
      }
      notesOpen = Boolean(draft.wireframes);
      if (typeof saved?.submissionId === "string") draftId = saved.submissionId;
      if (freelancers.some(({ id }) => id === saved?.preferredFreelancerId)) {
        preferredFreelancerId = saved.preferredFreelancerId;
      } else if (saved?.preferredFreelancerId) {
        draftWarning =
          "Your previous freelancer choice is unavailable. You can choose another freelancer or leave it open.";
      }
      if (Array.isArray(saved?.[wireframeImageField])) {
        const savedImages = saved[wireframeImageField].map(
          ({ name, type, data }) =>
            new File(
              [
                Uint8Array.from(atob(data), (character) =>
                  character.charCodeAt(0),
                ),
              ],
              name,
              { type },
            ),
        );
        if (!wireframeImageError(savedImages)) setImages(savedImages);
      }
    } catch {
      // The form stays usable when browser storage is unavailable.
    }
  });

  function setImages(files) {
    const selection = new DataTransfer();
    for (const file of files) selection.items.add(file);
    imageInput.files = selection.files;
    images = files;
  }

  function chooseImages(event) {
    const selected = Array.from(event.currentTarget.files);
    imageError = wireframeImageError(selected);
    setImages(imageError ? images : selected);
  }

  function storeImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () =>
        resolve({
          name: file.name,
          type: file.type,
          data: reader.result.split(",")[1],
        });
      reader.readAsDataURL(file);
    });
  }

  async function submitRequest({ formData, cancel }) {
    if (submitting) {
      cancel();
      return;
    }
    if (!signedIn) cancel();
    submitting = true;

    try {
      const values = Object.fromEntries(formData);
      values[wireframeImageField] = await Promise.all(images.map(storeImage));
      sessionStorage.setItem(draftKey, JSON.stringify(values));
      draftWarning = "";
    } catch {
      draftWarning =
        "This browser could not save the draft. You may need to re-enter your answers and attach the images again after signing in.";
    }

    if (!signedIn) {
      submitting = false;
      promptOpen = true;
      await tick();
      promptHeading?.focus();
      return;
    }

    return async ({ result, update }) => {
      try {
        if (
          result.type === "redirect" &&
          result.location === requestSubmittedUrl
        ) {
          try {
            sessionStorage.removeItem(draftKey);
          } catch {
            // A submitted request is still available in Workspace.
          }
        }
        await update();
      } finally {
        submitting = false;
      }
    };
  }
</script>

<section
  id="freelancer-request"
  class="request request-form-card"
  class:dashboard-request={dashboard}
  aria-labelledby="request-heading"
>
  <h2 id="request-heading">
    {dashboard ? "Create New Project Proposal" : "Request a freelancer"}
  </h2>
  <p class="request-description">
    Describe your website so a freelancer can understand what you need.
    {dashboard
      ? "Fields marked required must be completed."
      : "Only purpose and audience are required."}
  </p>
  {#if restored && signedIn}
    <p class="draft-notice" role="status">
      Your draft is ready to review and submit.
    </p>
  {/if}

  <form
    class="request-form"
    method="POST"
    {action}
    enctype="multipart/form-data"
    use:enhance={submitRequest}
  >
    <input type="hidden" name="submissionId" value={draftId || submissionId} />
    <div class="request-fields">
      {#if dashboard}
        <div class="request-field">
          <label for="brief-project-name">Project name (required)</label>
          <input
            id="brief-project-name"
            name="projectName"
            type="text"
            maxlength={projectNameLimit}
            required
            bind:value={draft.projectName}
          />
        </div>
        {@render freelancerPicker()}
      {/if}
      {#each fields as { name, hint } (name)}
        <div class="request-field">
          <label for={"brief-" + name}
            >{requestFieldLabels[name]}{requiredFields.includes(name)
              ? " (required)"
              : " (optional)"}</label
          >
          <p id={"brief-hint-" + name}>{hint}</p>
          <textarea
            id={"brief-" + name}
            {name}
            aria-describedby={"brief-hint-" + name}
            rows={requiredFields.includes(name) ? 3 : 2}
            maxlength={requestFieldLimit}
            required={requiredFields.includes(name)}
            bind:value={draft[name]}
          ></textarea>
        </div>
      {/each}
      <div class="request-field">
        <label for="wireframe-images">Wireframe images (optional)</label>
        <p id="wireframe-image-help">
          Attach up to {wireframeImageLimit} PNG, JPEG, or WebP images, {wireframeImageSize /
            1024} KB each.
        </p>
        <input
          id="wireframe-images"
          name={wireframeImageField}
          type="file"
          accept={wireframeImageTypes.join(",")}
          multiple
          aria-describedby="wireframe-image-help"
          bind:this={imageInput}
          onchange={chooseImages}
        />
        {#if imageError}<p class="alert" role="alert">{imageError}</p>{/if}
        {#if images.length}
          <ul class="attachments">
            {#each images as image, index}
              <li>
                <span>{image.name}</span>
                <button
                  class="remove-file"
                  type="button"
                  aria-label={"Remove " + image.name}
                  onclick={() => {
                    imageError = "";
                    setImages(
                      images.filter((_, position) => position !== index),
                    );
                  }}>Remove</button
                >
              </li>
            {/each}
          </ul>
        {/if}
      </div>
      {#snippet freelancerPicker()}
        <div class="request-field">
          <label for="preferred-freelancer"
            >Preferred freelancer (optional)</label
          >
          <p id="freelancer-picker-help">
            {freelancers.length
              ? dashboard
                ? "Choose a freelancer or leave it set to No Preference."
                : "Pick a registered freelancer or leave the choice open."
              : "No registered freelancers are available to select yet."}
          </p>
          <div class="select-control">
            <select
              id="preferred-freelancer"
              name="preferredFreelancerId"
              aria-describedby="freelancer-picker-help"
              bind:value={preferredFreelancerId}
            >
              <option value=""
                >{dashboard ? "No Preference" : "No preference"}</option
              >
              {#each freelancerOptions as { id, name } (id)}
                <option value={id}>{name}</option>
              {/each}
            </select>
          </div>
        </div>
      {/snippet}
      {#if !dashboard}
        {@render freelancerPicker()}
      {/if}
    </div>

    <details class="wireframe-notes" bind:open={notesOpen}>
      <summary>Add wireframe notes or a link</summary>
      <label for="brief-wireframes">Wireframe notes (optional)</label>
      <textarea
        id="brief-wireframes"
        name="wireframes"
        rows="2"
        maxlength={requestFieldLimit}
        bind:value={draft.wireframes}
      ></textarea>
    </details>

    <div class="request-actions">
      <button class="button" type="submit" disabled={submitting}>
        {submitting
          ? "Please wait…"
          : dashboard
            ? "Submit Proposal"
            : "Submit request"}
      </button>
    </div>
    {#if draftWarning}<p class="alert" role="status">{draftWarning}</p>{/if}

    {#if promptOpen || result?.needsAccount}
      <section class="account-prompt" aria-labelledby="request-account-heading">
        <h3
          id="request-account-heading"
          tabindex="-1"
          bind:this={promptHeading}
        >
          Log in or create an account
        </h3>
        <p>You’ll need a client account to submit this request.</p>
        <div class="account-links">
          <a class="button" href={requestAccountUrl("/login")}>Log in</a>
          <a href={requestAccountUrl("/register")}>Create an account</a>
        </div>
      </section>
    {/if}
    {#if result?.error}
      <p class="alert" role="alert">{result.error}</p>
      <p>
        If you attached wireframes, check that they are still selected before
        retrying.
      </p>
    {/if}
  </form>
</section>

<style>
  .request {
    margin: clamp(1.5rem, 4vw, 3rem) auto 0;
    scroll-margin-top: 1rem;
    font-size: 1rem;
  }

  .dashboard-request {
    max-width: none;
  }

  .dashboard-request input[type="text"] {
    margin-top: 0.25rem;
    border-color: var(--request-outline);
    border-radius: 0.5rem;
    background-color: var(--request-surface);
    font: inherit;
    line-height: 1.5;
  }

  h2 {
    margin-bottom: 0.5rem;
    font-size: clamp(1.625rem, 3vw, 2.25rem);
    line-height: 1.2;
  }

  p {
    margin: 0;
    color: var(--request-copy);
  }

  .request-description {
    max-width: 52ch;
  }

  .request-field p {
    font-size: 0.875rem;
    line-height: 1.5;
  }

  input[type="file"] {
    padding: 0.375rem;
    border-style: dashed;
    font-size: 0.875rem;
  }

  input[type="file"]::file-selector-button {
    margin-inline-end: 0.625rem;
    padding: 0.625rem 0.75rem;
    border: 1px solid var(--request-outline);
    border-radius: 0.375rem;
    background: var(--request-tint);
    color: var(--request-accent);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  .select-control {
    position: relative;
  }

  .select-control::after {
    content: "";
    position: absolute;
    top: calc(50% + 0.125rem);
    inset-inline-end: 1.125rem;
    width: 0.5rem;
    height: 0.5rem;
    border-block-end: 2px solid var(--request-accent);
    border-inline-end: 2px solid var(--request-accent);
    transform: translateY(-70%) rotate(45deg);
    pointer-events: none;
  }

  select {
    appearance: none;
    min-height: 2.875rem;
    padding-inline-end: 2.75rem;
  }

  .wireframe-notes {
    margin-block: 0 1.25rem;
  }

  .wireframe-notes summary {
    min-height: 2.75rem;
    padding-block: 0.625rem;
    font-size: 0.9375rem;
    line-height: 1.5;
  }

  .wireframe-notes label {
    margin-top: 0.375rem;
  }

  .attachments {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    list-style: none;
    margin: 0.25rem 0 0;
    padding: 0;
  }

  .attachments li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.25rem 0.75rem;
    border: 1px solid var(--line);
    border-radius: 0.5rem;
    overflow-wrap: anywhere;
  }

  .remove-file {
    background: transparent;
    color: var(--request-accent);
    padding: 0.5rem;
    font: inherit;
    font-size: 0.875rem;
    font-weight: 700;
  }

  .remove-file:hover {
    background: var(--request-tint);
    text-decoration: underline;
  }

  .account-prompt {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid var(--request-outline);
    border-radius: 0.5rem;
    background: var(--request-tint);
  }

  h3 {
    margin: 0 0 0.25rem;
    font-size: 1.125rem;
  }

  .account-links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem;
    margin-top: 0.75rem;
  }

  .account-links a:not(.button) {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .alert {
    margin-top: 1rem;
  }

  .draft-notice {
    margin-top: 0.75rem;
    font-weight: 700;
  }

  @media (forced-colors: active) {
    select {
      appearance: auto;
    }

    .select-control::after {
      display: none;
    }
  }
</style>
