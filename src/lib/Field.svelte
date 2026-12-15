<script lang="ts">
  let {
    label,
    name,
    value = "",
    type = "text",
    required = false,
  }: {
    label: string;
    name: string;
    value?: string | null;
    type?: import("svelte/elements").HTMLInputTypeAttribute;
    required?: boolean;
  } = $props();
</script>

<label>{label}<input {name} {type} value={value ?? ""} {required} /></label>
