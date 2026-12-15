import type { BackendClient } from "./supabase.ts";
import type { User, Project, WorkspaceData } from "../models.ts";
import { AccessError, requireProjectAccess, requireAccount } from "./access.ts";
import { result } from "./supabase.ts";
export class InputError extends AccessError {
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
const text = (f: FormData, key: string, max = 200) => {
  const value = f.get(key) ?? "";
  if (typeof value !== "string") throw new InputError(`${key} must be text.`);
  const s = value.trim();
  if (s.length > max) throw new InputError(`${key} is too long.`);
  return s;
};
const required = (f: FormData, key: string, max = 200) => {
  const s = text(f, key, max);
  if (!s) throw new InputError(`${key} is required.`);
  return s;
};
const date = (f: FormData, key: string) => {
  const s = text(f, key);
  if (
    s &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(s) ||
      Number.isNaN(Date.parse(s)) ||
      new Date(s).toISOString().slice(0, 10) !== s)
  )
    throw new InputError("Use a valid date.");
  return s || null;
};
async function change(query: {
  select(columns: string): {
    single(): PromiseLike<{ data: { id: string } | null; error: unknown }>;
  };
}) {
  return result(query.select("id").single());
}
export async function projectWorkspace(
  client: BackendClient,
  user: User,
  url: URL,
): Promise<WorkspaceData> {
  requireAccount({ user });
  const owner = user.role === "freelancer";
  const clients = owner
    ? await result(client.from("clients").select("*").order("name"))
    : [];
  const records = await result(
    client
      .from("projects")
      .select("*,clients(name,archived)")
      .order("created_at", { ascending: false }),
  );
  const projects = records.map((p) => ({
    ...p,
    client_name: p.clients?.name ?? "Client",
    client_archived: p.clients?.archived ?? false,
  }));
  const id = url.searchParams.get("project"),
    project = id ? projects.find((p) => p.id === id) : null;
  if (id && !project) throw new InputError("Project unavailable.", 404);
  const tasks = project
    ? await result(
        client
          .from("tasks")
          .select("*")
          .eq("project_id", project.id)
          .order("created_at"),
      )
    : [];
  const messages = project
    ? await result(client.rpc("project_message_feed", { project: project.id }))
    : [];
  return {
    user,
    owner,
    clients,
    projects,
    project,
    tasks,
    messages,
    isPreview: false,
    canWrite: true,
    view: url.searchParams.get("view") || "overview",
  };
}
export async function mutateProject(
  client: BackendClient,
  user: User,
  f: FormData,
) {
  requireAccount({ user });
  const kind = required(f, "kind"),
    id = text(f, "id"),
    projectId = text(f, "project_id");
  if (kind === "profile") {
    await result(
      client
        .from("profiles")
        .update({ name: required(f, "name", 100) })
        .eq("id", user.id)
        .select("id")
        .single(),
    );
    return "/projects?view=settings";
  }
  if (kind === "claim-invite") {
    if (user.role !== "client")
      throw new InputError("Only clients can claim invitations.", 403);
    if (
      !(await result(
        client.rpc("claim_client_invitation", {
          token: required(f, "token", 128),
        }),
      ))
    )
      throw new InputError(
        "Invitation is invalid, expired, or does not match your account email.",
      );
    return "/projects";
  }
  if (kind.startsWith("message")) {
    await requireProjectAccess(client, user, projectId);
    if (kind === "message")
      await change(
        client.from("messages").insert({
          project_id: projectId,
          sender_id: user.id,
          content: required(f, "content", 2000),
        }),
      );
    else if (kind === "message-edit")
      await change(
        client
          .from("messages")
          .update({
            content: required(f, "content", 2000),
            edited_at: new Date().toISOString(),
          })
          .eq("id", id)
          .eq("project_id", projectId),
      );
    else if (kind === "message-delete")
      await change(
        client
          .from("messages")
          .delete()
          .eq("id", id)
          .eq("project_id", projectId),
      );
    else throw new InputError("Unknown message action.");
    return "/projects?project=" + projectId;
  }
  if (user.role !== "freelancer")
    throw new InputError("Only the workspace owner can make this change.", 403);
  if (kind === "invite")
    return {
      invitation: await result(
        client.rpc("create_client_invitation", { client: id }),
      ),
      clientId: id,
    };
  if (kind === "client" || kind === "client-edit") {
    const payload = {
      name: required(f, "name"),
      email: required(f, "email", 254).toLowerCase(),
    };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email))
      throw new InputError("Use a valid client email.");
    if (kind === "client")
      await change(
        client.from("clients").insert({ ...payload, owner_id: user.id }),
      );
    else
      await change(
        client
          .from("clients")
          .update(payload)
          .eq("id", id)
          .eq("owner_id", user.id),
      );
    return "/projects?view=clients";
  }
  if (kind === "client-archive") {
    await change(
      client
        .from("clients")
        .update({ archived: true })
        .eq("id", id)
        .eq("owner_id", user.id),
    );
    return "/projects?view=clients";
  }
  if (kind === "project" || kind === "project-edit") {
    const progress = Number(required(f, "progress")),
      status = required(f, "status");
    if (
      !Number.isInteger(progress) ||
      progress < 0 ||
      progress > 100 ||
      !["Planning", "In progress", "In review", "Completed"].includes(status)
    )
      throw new InputError("Check status and progress.");
    const editableDetails = {
      deadline: date(f, "deadline"),
      status: status as Project["status"],
      progress,
    };
    if (kind === "project-edit") {
      const saved = await change(
        client
          .from("projects")
          .update(editableDetails)
          .eq("id", id)
          .eq("owner_id", user.id),
      );
      return "/projects?project=" + saved.id;
    }

    const contact = await result(
      client
        .from("clients")
        .select("id")
        .eq("id", required(f, "client_id"))
        .eq("owner_id", user.id)
        .eq("archived", false)
        .maybeSingle(),
    );
    if (!contact)
      throw new InputError("Choose an active client in your workspace.");
    const payload = {
      ...editableDetails,
      name: required(f, "name"),
      description: text(f, "description", 2000),
      client_id: contact.id,
    };
    const saved = await change(
      client.from("projects").insert({ ...payload, owner_id: user.id }),
    );
    return "/projects?project=" + saved.id;
  }
  await requireProjectAccess(client, user, projectId, true);
  if (kind === "project-archive") {
    await change(
      client.from("projects").update({ archived: true }).eq("id", projectId),
    );
    return "/projects?view=projects";
  }
  if (kind === "task" || kind === "task-edit") {
    const type = required(f, "type");
    if (!["Task", "Milestone"].includes(type))
      throw new InputError("Choose task or milestone.");
    const payload = {
      title: required(f, "title"),
      type: type as "Task" | "Milestone",
      due: date(f, "due"),
      visible: Boolean(f.get("visible")),
    };
    if (kind === "task")
      await change(
        client.from("tasks").insert({ ...payload, project_id: projectId }),
      );
    else
      await change(
        client
          .from("tasks")
          .update(payload)
          .eq("id", id)
          .eq("project_id", projectId),
      );
  } else if (kind === "task-toggle") {
    const item = await result(
      client
        .from("tasks")
        .select("done")
        .eq("id", id)
        .eq("project_id", projectId)
        .single(),
    );
    await change(
      client
        .from("tasks")
        .update({ done: !item.done })
        .eq("id", id)
        .eq("project_id", projectId),
    );
  } else if (kind === "task-delete") {
    if (f.get("confirm") !== "yes")
      throw new InputError("Confirm permanent deletion.");
    await change(
      client.from("tasks").delete().eq("id", id).eq("project_id", projectId),
    );
  } else throw new InputError("Unknown action.");
  return "/projects?project=" + projectId;
}
