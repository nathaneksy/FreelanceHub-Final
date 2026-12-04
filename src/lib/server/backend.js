// src/lib/server/backend.js
import fs from "node:fs";
import path from "node:path";

export const backendStatus = Object.freeze({
  database: "json_store",
  authentication: "session_cookie",
  writesEnabled: true,
});

export const backendUnavailableMessage =
  "Accounts and saving are unavailable until the team connects its database and authentication provider.";

export function unavailableAction() {
  return { status: 503, data: { error: backendUnavailableMessage } };
}

const DATA_FILE = path.resolve("data/workspace.json");

const initialData = {
  users: [
    { id: 1, name: "Alex Morgan", email: "alex@example.com", role: "freelancer" },
    { id: 2, name: "Jordan Taylor", email: "jordan@example.com", role: "client" },
  ],
  clients: [
    {
      id: 1,
      owner_id: 1,
      name: "Acorn Studio",
      email: "jordan@example.com",
      archived: 0,
      user_id: 2,
      invite: null,
    },
  ],
  projects: [
    {
      id: 1,
      owner_id: 1,
      client_id: 1,
      name: "Brand refresh",
      description: "A thoughtful identity for a growing studio.",
      deadline: "2026-12-15",
      status: "In progress",
      progress: 40,
      archived: 0,
      client_archived: 0,
      client_name: "Acorn Studio",
    },
  ],
  tasks: [
    {
      id: 1,
      project_id: 1,
      title: "Share initial concepts",
      type: "Milestone",
      due: "2026-12-01",
      visible: 1,
      done: 0,
    },
    {
      id: 2,
      project_id: 1,
      title: "Prepare internal review notes",
      type: "Task",
      due: "2026-11-30",
      visible: 0,
      done: 0,
    },
  ],
  messages: [
    {
      id: 1,
      project_id: 1,
      sender_id: 1,
      sender: "Alex Morgan",
      content: "Sample project update: initial concepts are underway.",
      created: "2026-11-19 12:00:00",
    },
  ],
};

function readStore() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
      return structuredClone(initialData);
    }
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
  } catch {
    return structuredClone(initialData);
  }
}

function writeStore(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function nextId(items) {
  return items.length ? Math.max(...items.map((i) => Number(i.id) || 0)) + 1 : 1;
}

export function loadWorkspace(searchParams, sessionUser) {
  const store = readStore();
  const role =
    sessionUser?.role ||
    (searchParams.get("role") === "client" ? "client" : "freelancer");
  const owner = role === "freelancer";

  const user =
    sessionUser ||
    (owner ? store.users[0] : store.users[1]);

  const visibleProjects = owner
    ? store.projects.filter((p) => !p.archived)
    : store.projects.filter((p) => !p.archived && !p.client_archived);

  const projectId = searchParams.get("project");
  const project = projectId
    ? visibleProjects.find((p) => p.id === Number(projectId)) || null
    : null;

  const view = searchParams.get("view") || "overview";
  const allowed = owner
    ? ["overview", "clients", "projects", "settings"]
    : ["overview", "projects", "settings"];

  return {
    isPreview: false,
    canWrite: true,
    user,
    owner,
    view: allowed.includes(view) ? view : "overview",
    clients: owner ? store.clients.filter((c) => !c.archived) : [],
    projects: visibleProjects,
    project,
    tasks: project
      ? store.tasks.filter((t) => t.project_id === project.id && (owner || t.visible))
      : [],
    messages: project
      ? store.messages.filter((m) => m.project_id === project.id)
      : [],
  };
}

export function handleMutation(formData, sessionUser) {
  const store = readStore();
  const kind = String(formData.get("kind") || "").trim();
  const id = Number(formData.get("id") || 0);
  const projectId = Number(formData.get("project_id") || 0);

  if (!kind) {
    return { status: 400, data: { error: "Missing action kind." } };
  }

  try {
    switch (kind) {
      case "create-client":
      case "add-client": {
        const name = String(formData.get("name") || "").trim();
        const email = String(formData.get("email") || "").trim();
        if (!name || !email) {
          return { status: 400, data: { error: "Client name and email are required." } };
        }
        store.clients.push({
          id: nextId(store.clients),
          owner_id: 1,
          name,
          email,
          archived: 0,
          user_id: null,
          invite: crypto.randomUUID(),
        });
        break;
      }

      case "project": {
        const name = String(formData.get("name") || "").trim();
        const clientId = Number(formData.get("client_id") || 0);
        const client = store.clients.find((c) => c.id === clientId);

        if (!name) {
          return { status: 400, data: { error: "Project name is required." } };
        }

        store.projects.push({
          id: nextId(store.projects),
          owner_id: sessionUser?.id || 1,
          client_id: clientId || 1,
          name,
          description: String(formData.get("description") || "").trim(),
          deadline: String(formData.get("deadline") || ""),
          status: String(formData.get("status") || "Planning"),
          progress: Math.min(100, Math.max(0, Number(formData.get("progress") || 0))),
          archived: 0,
          client_archived: 0,
          client_name: client?.name || "Client",
        });
        break;
      }

      case "project-edit": {
        const project = store.projects.find((p) => p.id === id);
        if (!project) {
          return { status: 404, data: { error: "Project not found." } };
        }

        const name = String(formData.get("name") || "").trim();
        const clientId = Number(formData.get("client_id") || project.client_id);
        const client = store.clients.find((c) => c.id === clientId);

        if(!name) {
          return { status: 400, data: { error: "Project name is required." } };
        }

        project.name = name;
        project.client_id = clientId;
        project.client_name = client?.name || project.client_name;
        project.deadline = String(formData.get("deadline") || "");
        project.status = String(formData.get("status") || project.status);
        project.progress = Math.min(100, Math.max(0, Number(formData.get("progress") || 0)));
        project.description = String(formData.get("description") || "").trim();
        break;
      }

      case "task": {
        const title = String(formData.get("title") || "").trim();
        if (!title || !projectId) {
          return { status: 400, data: { error: "Task title and project ID are required." } };
        }
        store.tasks.push({
          id: nextId(store.tasks),
          project_id: projectId,
          title,
          type: String(formData.get("type") || "Task"),
          due: String(formData.get("due") || ""),
          visible: formData.get("visible") ? 1 : 0,
          done: 0,
        });
        break;
      }

      case "task-edit": {
        const task = store.tasks.find((t) => t.id === id);
        if (!task) {
          return { status: 404, data: { error: "Task not found." } };
        }
        const title = String(formData.get("title") || "").trim();
        if (!title) {
          return { status: 400, data: { error: "Task title is required." } };
        }
        task.title = title;
        task.type = String(formData.get("type") || task.type);
        task.due = String(formData.get("due") || "");
        task.visible = formData.get("visible") ? 1 : 0;
        break;
      }

      case "toggle-task":
      case "toggle-work": {
        const task = store.tasks.find((t) => t.id === id);
        if (!task) return { status: 404, data: { error: "Task not found." } };
        task.done = task.done ? 0 : 1;

        // Recalculate project progress automatically
        const projectTasks = store.tasks.filter((t) => t.project_id === task.project_id);
        const project = store.projects.find((p) => p.id === task.project_id);
        if (project && projectTasks.length > 0) {
          const completed = projectTasks.filter((t) => t.done).length;
          project.progress = Math.round((completed / projectTasks.length) * 100);
        }
        break;
      }

      case "post-message":
      case "send-message":
      case "add-message": {
        const content = String(formData.get("content") || formData.get("message") || "").trim();
        if (!content || !projectId) {
          return { status: 400, data: { error: "Message cannot be empty." } };
        }
        store.messages.push({
          id: nextId(store.messages),
          project_id: projectId,
          sender_id: sessionUser?.id || 1,
          sender: sessionUser?.name || "Alex Morgan",
          content,
          created: new Date().toISOString().replace("T", " ").slice(0, 19),
        });
        break;
      }

      case "archive-project": {
        const project = store.projects.find((p) => p.id === id);
        if (project) project.archived = 1;
        break;
      }

      case "archive-client": {
        const client = store.clients.find((c) => c.id === id);
        if (client) client.archived = 1;
        break;
      }

      default:
        return { status: 400, data: { error: `Unhandled action kind: ${kind}` } };
    }

    writeStore(store);
    return { status: 200, data: { success: true } };
  } catch (err) {
    console.error("Mutation error:", err);
    return { status: 500, data: { error: "Failed to save changes." } };
  }
}