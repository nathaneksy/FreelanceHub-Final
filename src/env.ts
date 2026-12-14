import { defineEnvVars } from "@sveltejs/kit/env";
export const variables = defineEnvVars({
  SUPABASE_URL: {
    schema: (value) => value || "",
    description: "Supabase project URL, read at runtime.",
  },
  SUPABASE_PUBLISHABLE_KEY: {
    schema: (value) => value || "",
    description: "Publishable key; no service-role key is used.",
  },
});
