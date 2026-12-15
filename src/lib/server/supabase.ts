import type { RequestEvent, Cookies } from "@sveltejs/kit";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types.ts";
import type { User, Role } from "../models.ts";
import type {
  ClientAccountFlow,
  FreelancerRequestRepository,
} from "./contracts.ts";
export interface BackendSettings {
  PUBLIC_SUPABASE_URL: string;
  PUBLIC_SUPABASE_PUBLISHABLE_KEY: string;
}
export type BackendClient = SupabaseClient<Database>;
import { requireActor, supportedRole } from "./access.ts";
import { createServerClient } from "@supabase/ssr";
import { createHash } from "node:crypto";
import { accountDestination } from "../request-flow.ts";
import { SignupError, signupDiagnostic } from "./signup-errors.ts";
export function configured(settings: BackendSettings) {
  return Boolean(
    settings.PUBLIC_SUPABASE_URL && settings.PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
export function makeClient(
  event: Pick<RequestEvent, "cookies" | "url">,
  settings: BackendSettings,
) {
  const projectUrl = new URL(settings.PUBLIC_SUPABASE_URL);
  if (projectUrl.pathname !== "/" || projectUrl.search || projectUrl.hash) {
    throw new Error(
      "SUPABASE_URL must be the project base URL without /rest/v1, /auth/v1, query parameters, or a fragment.",
    );
  }
  return createServerClient<Database>(
    settings.PUBLIC_SUPABASE_URL,
    settings.PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => event.cookies.getAll(),
        setAll: (items) => {
          for (const { name, value, options } of items)
            event.cookies.set(name, value, {
              ...options,
              path: "/",
              httpOnly: true,
              sameSite: "lax",
              secure: event.url.protocol === "https:",
            });
        },
      },
    },
  );
}
export async function result<T>(
  query: PromiseLike<{ data: T; error: unknown }> | { data: T; error: unknown },
) {
  const { data, error } = await query;
  if (error) throw new Error("Database operation failed", { cause: error });
  return data!;
}
export async function verifiedAccount(
  client: BackendClient,
): Promise<User | null> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  const profile = await result(
    client
      .from("profiles")
      .select("id,name,role")
      .eq("id", data.user.id)
      .single(),
  );
  if (profile.id !== data.user.id || !supportedRole(profile.role)) return null;
  return { ...profile, email: data.user.email ?? "" };
}
export function accountProvider(
  client: BackendClient,
  origin: string,
  cookies?: Cookies,
): ClientAccountFlow {
  async function register(
    input: Parameters<ClientAccountFlow["registerClient"]>[0],
    role: Role,
  ) {
    const { data, error } = await client.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { name: input.name, role },
        emailRedirectTo: origin + "/auth/callback",
      },
    });
    if (error) {
      const failure = new SignupError(error.code);
      // Do not log provider messages, credentials, email addresses, or tokens.
      console.warn("Supabase signup failed", {
        ...signupDiagnostic(error),
        appStatus: failure.status,
      });
      throw failure;
    }
    cookies?.set(
      "fh_auth_return_to",
      accountDestination(input.returnTo, role),
      {
        path: "/",
        maxAge: 3600,
        httpOnly: true,
        sameSite: "lax",
        secure: origin.startsWith("https:"),
      },
    );
    return data.session ? "signed-in" : "confirmation-required";
  }
  return {
    signIn: async (input) => {
      const { error } = await client.auth.signInWithPassword(input);
      return error ? null : verifiedAccount(client);
    },
    registerClient: (input) => register(input, "client"),
    registerFreelancer: (input) => register(input, "freelancer"),
  };
}
export function requestProvider(client: BackendClient, user?: User | null) {
  const directory = {
    listSelectable: () => result(client.rpc("selectable_freelancers")),
  };
  const requests: FreelancerRequestRepository = {
    async createForClient(
      clientId,
      submissionId,
      brief,
      { preferredFreelancer, wireframeImages },
    ) {
      requireActor(user, clientId, "client");
      await result(
        client.from("freelancer_requests").upsert(
          {
            client_id: clientId,
            submission_id: submissionId,
            brief,
            preferred_freelancer_id: preferredFreelancer?.id || null,
          },
          { onConflict: "client_id,submission_id", ignoreDuplicates: true },
        ),
      );
      const row = await result(
        client
          .from("freelancer_requests")
          .select("id,ready")
          .eq("client_id", clientId)
          .eq("submission_id", submissionId)
          .single(),
      );
      if (row.ready) return;
      for (let index = 0; index < wireframeImages.length; index++) {
        const image = wireframeImages[index],
          bytes = Buffer.from(await image.arrayBuffer()),
          hash = createHash("sha256").update(bytes).digest("hex");
        const extensions: Record<string, string> = {
          "image/png": "png",
          "image/jpeg": "jpg",
          "image/webp": "webp",
        };
        const ext = extensions[image.type];
        if (!ext) throw new Error("Unsupported image");
        const path = `${clientId}/${submissionId}/${index}-${hash}.${ext}`;
        const upload = await client.storage
          .from("wireframes")
          .upload(path, bytes, { contentType: image.type, upsert: false });
        if (upload.error && String(upload.error.statusCode) !== "409")
          throw new Error("Image upload failed", { cause: upload.error });
        await result(
          client.from("wireframes").upsert(
            {
              request_id: row.id,
              object_path: path,
              name: image.name.slice(0, 255),
            },
            { onConflict: "object_path", ignoreDuplicates: true },
          ),
        );
      }
      await result(
        client
          .from("freelancer_requests")
          .update({ ready: true })
          .eq("id", row.id)
          .select("id")
          .single(),
      );
    },
    async listForClient(clientId) {
      requireActor(user, clientId, "client");
      const rows = await result(
        client
          .from("freelancer_requests")
          .select("*,wireframes(id,name,object_path)")
          .eq("client_id", clientId)
          .eq("ready", true)
          .order("created_at", { ascending: false }),
      );
      const names = new Map(
        (await directory.listSelectable()).map((p) => [p.id, p.name]),
      );
      return Promise.all(
        rows.map(async (r) => ({
          id: r.id,
          brief: r.brief,
          status: r.status,
          styleGuide: r.style_guide,
          preferredFreelancer: r.preferred_freelancer_id
            ? {
                id: r.preferred_freelancer_id,
                name: names.get(r.preferred_freelancer_id) || "Freelancer",
              }
            : null,
          acceptedFreelancer: r.accepted_freelancer_id
            ? {
                id: r.accepted_freelancer_id,
                name: names.get(r.accepted_freelancer_id) || "Freelancer",
              }
            : null,
          wireframeImages: await Promise.all(
            r.wireframes.map(async (f) => {
              const signed = await result(
                client.storage
                  .from("wireframes")
                  .createSignedUrl(f.object_path, 60),
              );
              return { id: f.id, name: f.name, url: signed.signedUrl };
            }),
          ),
        })),
      );
    },
    async listForFreelancer(freelancerId) {
      requireActor(user, freelancerId, "freelancer");
      const response = await client.rpc("freelancer_proposals");
      if (response.error?.code === "PGRST202") {
        // A hosted database can still be on the previous migration.
        const rows = await result(client.rpc("freelancer_request_summaries"));
        return {
          detailsAvailable: false,
          requests: rows.map(({ id, status, purpose, audience }) => ({
            id,
            status,
            projectName: purpose,
            clientName: null,
            preferredFreelancerName: null,
            brief: { purpose, audience },
            wireframeImages: [],
          })),
        };
      }
      const rows = await result(response);
      const requests = await Promise.all(
        rows.map(async (row) => ({
          id: row.id,
          status: row.status,
          projectName: row.project_name,
          clientName: row.client_name,
          preferredFreelancerName: row.preferred_freelancer_name,
          brief: row.brief,
          wireframeImages: await Promise.all(
            row.wireframe_images.map(async (image) => {
              const { data } = await client.storage
                .from("wireframes")
                .createSignedUrl(image.object_path, 60);
              return {
                id: image.id,
                name: image.name,
                url: data?.signedUrl ?? null,
              };
            }),
          ),
        })),
      );
      return { requests, detailsAvailable: true };
    },
    acceptForFreelancer: (freelancerId, id) => {
      requireActor(user, freelancerId, "freelancer");
      return result(client.rpc("accept_freelancer_request", { request: id }));
    },
    saveStyleGuideForClient: (clientId, id, guide) => {
      requireActor(user, clientId, "client");
      return result(
        client.rpc("save_request_style_guide", { request: id, guide }),
      );
    },
  };
  return { directory, requests };
}
