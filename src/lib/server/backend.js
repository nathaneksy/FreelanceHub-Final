// src/lib/server/backend.js
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export const backendStatus = Object.freeze({
  database: "not_configured",
  authentication: "not_configured",
  writesEnabled: false,
});

export const backendUnavailableMessage =
  "Accounts and saving are unavailable until the team connects its database and authentication provider.";

export function unavailableAction() {
  return { status: 503, data: { error: backendUnavailableMessage } };
}

const DATA_FILE = path.resolve("data/workspace.json");

const initialData = {
  users: [
    {
      id: 1,
      name: "Alex Morgan",
      email: "alex@example.com",
      role: "freelancer",
    },
    {
      id: 2,
      name: "Jordan Taylor",
      email: "jordan@example.com",
      role: "client",
      client_id: 1,
    },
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
  requests: [
    {
      id: 101,
      client_id: 1,
      client_name: "Acorn Studio",
      developer_id: 1,
      developer_name: "Alex Morgan",
      title: "E-commerce checkout redesign",
      summary: "Streamlined 2-step checkout flow with Stripe integration.",
      budget: "$2,500",
      target_deadline: "2027-01-20",
      status: "assigned",
      developer_accepted: 0,
      client_confirmed: 0,
      project_id: null,
      created: "2026-12-07 13:00:00",
    },
  ],
  request_messages: [],
};

function readStore() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
      return structuredClone(initialData);
    }
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    return {
      ...structuredClone(initialData),
      ...parsed,
    };
  } catch {
    return structuredClone(initialData);
  }
}

function writeStore(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function nextId(items) {
  return items.length
    ? Math.max(...items.map((i) => Number(i.id) || 0)) + 1
    : 1;
}

export function loadWorkspace(searchParams, sessionUser) {
  const store = readStore();
  const role =
    sessionUser?.role ||
    (searchParams.get("role") === "client" ? "client" : "freelancer");
  const owner = role === "freelancer";

  const user = sessionUser || (owner ? store.users[0] : store.users[1]);

  const visibleProjects = owner
    ? store.projects.filter((p) => !p.archived)
    : store.projects.filter((p) => !p.archived && !p.client_archived);

  const projectId = searchParams.get("project");
  const project = projectId
    ? visibleProjects.find((p) => p.id === Number(projectId)) || null
    : null;

  const requestId = searchParams.get("request");
  const activeRequest = requestId
    ? store.requests.find((r) => r.id === Number(requestId)) || null
    : null;

  const view = searchParams.get("view") || "overview";
  const allowed = owner
    ? ["overview", "requests", "clients", "projects", "settings"]
    : ["overview", "requests", "projects", "settings"];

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
      ? store.tasks.filter(
          (t) => t.project_id === project.id && (owner || t.visible),
        )
      : [],
    messages: project
      ? store.messages.filter((m) => m.project_id === project.id)
      : [],
    requests: store.requests.filter((r) =>
      owner
        ? r.developer_id === user.id || r.status === "submitted"
        : r.client_id === (user.client_id || 1),
    ),
    activeRequest,
    requestMessages: activeRequest
      ? store.request_messages.filter((m) => m.request_id === activeRequest.id)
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
      case "client":
      case "create-client": {
        const name = String(formData.get("name") || "").trim();
        const email = String(formData.get("email") || "").trim();
        if (!name || !email) {
          return {
            status: 400,
            data: { error: "Client name and email are required." },
          };
        }
        store.clients.push({
          id: nextId(store.clients),
          owner_id: sessionUser?.id || 1,
          name,
          email,
          archived: 0,
          user_id: null,
          invite: crypto.randomUUID(),
        });
        break;
      }

      case "client-archive":
      case "archive-client": {
        const client = store.clients.find((c) => c.id === id);
        if (client) client.archived = 1;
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
          progress: Math.min(
            100,
            Math.max(0, Number(formData.get("progress") || 0)),
          ),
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

        if (!name) {
          return { status: 400, data: { error: "Project name is required." } };
        }

        project.name = name;
        project.client_id = clientId;
        project.client_name = client?.name || project.client_name;
        project.deadline = String(formData.get("deadline") || "");
        project.status = String(formData.get("status") || project.status);
        project.progress = Math.min(
          100,
          Math.max(0, Number(formData.get("progress") || 0)),
        );
        project.description = String(formData.get("description") || "").trim();
        break;
      }

      case "project-archive":
      case "archive-project": {
        const project = store.projects.find((p) => p.id === id);
        if (project) project.archived = 1;
        break;
      }

      case "task": {
        const title = String(formData.get("title") || "").trim();
        if (!title || !projectId) {
          return {
            status: 400,
            data: { error: "Task title and project ID are required." },
          };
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

      case "task-toggle":
      case "toggle-task": {
        const task = store.tasks.find((t) => t.id === id);
        if (!task) return { status: 404, data: { error: "Task not found." } };
        task.done = task.done ? 0 : 1;

        const projectTasks = store.tasks.filter(
          (t) => t.project_id === task.project_id,
        );
        const project = store.projects.find((p) => p.id === task.project_id);
        if (project && projectTasks.length > 0) {
          const completed = projectTasks.filter((t) => t.done).length;
          project.progress = Math.round(
            (completed / projectTasks.length) * 100,
          );
        }
        break;
      }

      case "task-delete": {
        store.tasks = store.tasks.filter((t) => t.id !== id);
        break;
      }

      case "message":
      case "post-message": {
        const content = String(
          formData.get("content") || formData.get("message") || "",
        ).trim();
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

      case "request-assign": {
        const req = store.requests.find((r) => r.id === id);
        const devId = Number(formData.get("developer_id") || 0);
        const dev = store.users.find((u) => u.id === devId);
        if (!req || !dev) {
          return {
            status: 400,
            data: { error: "Valid request and developer required." },
          };
        }
        req.developer_id = dev.id;
        req.developer_name = dev.name;
        req.status = "assigned";
        break;
      }

      case "request-question": {
        const req = store.requests.find((r) => r.id === id);
        const content = String(formData.get("content") || "").trim();
        if (!req || !content) {
          return {
            status: 400,
            data: { error: "Question or reply cannot be empty." },
          };
        }
        store.request_messages.push({
          id: nextId(store.request_messages),
          request_id: req.id,
          sender_id: sessionUser?.id || 1,
          sender: sessionUser?.name || "Alex Morgan",
          content,
          created: new Date().toISOString().replace("T", " ").slice(0, 19),
        });
        if (req.status === "assigned") req.status = "clarifying";
        break;
      }

      case "request-accept": {
        const req = store.requests.find((r) => r.id === id);
        if (!req) return { status: 404, data: { error: "Request not found." } };
        req.developer_accepted = 1;
        req.status = "accepted";
        break;
      }

      case "request-confirm": {
        const req = store.requests.find((r) => r.id === id);
        if (!req) return { status: 404, data: { error: "Request not found." } };
        if (!req.developer_accepted) {
          return {
            status: 400,
            data: {
              error: "Developer must accept before client confirmation.",
            },
          };
        }

        const newProjectId = nextId(store.projects);
        store.projects.push({
          id: newProjectId,
          owner_id: req.developer_id,
          client_id: req.client_id,
          name: req.title,
          description: req.summary,
          deadline: "",
          status: "Planning",
          progress: 0,
          archived: 0,
          client_archived: 0,
          client_name: req.client_name,
        });

        store.tasks.push({
          id: nextId(store.tasks),
          project_id: newProjectId,
          title: "Review brief goals & target audience",
          type: "Milestone",
          due: "",
          visible: 1,
          done: 0,
        });

        if (req.sitemap) {
          store.tasks.push({
            id: nextId(store.tasks),
            project_id: newProjectId,
            title: "Finalize site map & page structure",
            type: "Task",
            due: "",
            visible: 1,
            done: 0,
          });
        }

        req.client_confirmed = 1;
        req.status = "confirmed";
        req.project_id = newProjectId;
        break;
      }

      default:
        return {
          status: 400,
          data: { error: `Unhandled action kind: ${kind}` },
        };
    }

    writeStore(store);
    return { status: 200, data: { success: true } };
  } catch (err) {
    console.error("Mutation error:", err);
    return { status: 500, data: { error: "Failed to save changes." } };
  }
}

export function getUserById(id) {
  if (!id) return null;
  const store = readStore();
  const user = store.users.find((u) => Number(u.id) === Number(id));
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    client_id: user.client_id || null,
  };
}

export function createAccountAuth(cookies) {
  return {
    async signIn({ email, password }) {
      const store = readStore();
      const cleanEmail = email.toLowerCase();
      const user = store.users.find(
        (u) => u.email.toLowerCase() === cleanEmail,
      );
      if (!user) return null;
      if (user.password && user.password !== password) return null;

      cookies.set("fh_session", String(user.id), {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 7,
      });

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        client_id: user.client_id || null,
      };
    },

    async registerClient({ name, email, password }) {
      const store = readStore();
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = name.trim();

      if (store.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return null;
      }

      const newUserId = nextId(store.users);
      const newClientId = nextId(store.clients);

      store.clients.push({
        id: newClientId,
        owner_id: 1,
        name: cleanName,
        email: cleanEmail,
        archived: 0,
        user_id: newUserId,
        invite: null,
      });

      const newUser = {
        id: newUserId,
        name: cleanName,
        email: cleanEmail,
        password,
        role: "client",
        client_id: newClientId,
      };

      store.users.push(newUser);
      writeStore(store);

      cookies.set("fh_session", String(newUser.id), {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 7,
      });

      return {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        client_id: newUser.client_id,
      };
    },

    async signOut() {
      cookies.delete("fh_session", { path: "/" });
    },
  };
}

export const freelancerDirectory = {
  async listSelectable() {
    const store = readStore();
    return store.users
      .filter((u) => u.role === "freelancer")
      .map((u) => ({ id: String(u.id), name: u.name }));
  },
};

export const freelancerRequests = {
  async listForClient(clientUserId) {
    const store = readStore();
    const clientRecord = store.clients.find(
      (c) => Number(c.user_id) === Number(clientUserId),
    );
    return store.requests
      .filter(
        (r) =>
          Number(r.client_user_id) === Number(clientUserId) ||
          (clientRecord && Number(r.client_id) === Number(clientRecord.id)),
      )
      .map((r) => ({
        id: String(r.id),
        brief: {
          purpose: r.purpose || "",
          audience: r.audience || "",
          personas: r.personas || "",
          sitemap: r.sitemap || "",
          wireframes: r.wireframe_notes || "",
        },
        status: r.status === "accepted" ? "accepted" : "pending",
        preferredFreelancer: r.developer_id
          ? { id: String(r.developer_id), name: r.developer_name }
          : null,
        wireframeImages: (r.wireframes || []).map((img, idx) => ({
          id: String(idx + 1),
          url: img.dataUrl,
          name: img.name,
        })),
        acceptedFreelancer: r.accepted_freelancer || null,
        styleGuide: r.style_guide || {},
      }));
  },

  async listForFreelancer(freelancerUserId) {
    const store = readStore();
    return store.requests
      .filter(
        (r) =>
          !r.developer_id ||
          Number(r.developer_id) === Number(freelancerUserId),
      )
      .map((r) => ({
        id: String(r.id),
        status: r.status === "accepted" ? "accepted" : "pending",
        purpose: r.purpose || r.title || "",
        audience: r.audience || "",
      }));
  },

  async createForClient(
    clientUserId,
    submissionId,
    brief,
    { preferredFreelancer, wireframeImages = [] } = {},
  ) {
    const store = readStore();
    if (store.requests.some((r) => r.submission_id === submissionId)) {
      return;
    }

    const clientUser = store.users.find(
      (u) => Number(u.id) === Number(clientUserId),
    );
    const clientRecord =
      store.clients.find((c) => Number(c.user_id) === Number(clientUserId)) ||
      store.clients[0];

    const assignedDev = preferredFreelancer
      ? store.users.find((u) => String(u.id) === String(preferredFreelancer.id))
      : null;

    const wireframes = await Promise.all(
      wireframeImages.map(async (file) => {
        const buffer = Buffer.from(await file.arrayBuffer());
        return {
          name: file.name,
          type: file.type,
          dataUrl: `data:${file.type};base64,${buffer.toString("base64")}`,
        };
      }),
    );

    const firstLine = (brief.purpose || "").split("\n")[0].trim();
    const title =
      firstLine.length > 60
        ? firstLine.slice(0, 57) + "..."
        : firstLine || "New Website Brief";

    store.requests.push({
      id: nextId(store.requests),
      submission_id: submissionId,
      client_id: clientRecord?.id || 1,
      client_user_id: Number(clientUserId),
      client_name: clientRecord?.name || clientUser?.name || "Client",
      developer_id: assignedDev ? assignedDev.id : null,
      developer_name: assignedDev ? assignedDev.name : null,
      title,
      purpose: brief.purpose || "",
      audience: brief.audience || "",
      personas: brief.personas || "",
      sitemap: brief.sitemap || "",
      wireframe_notes: brief.wireframes || "",
      wireframes,
      status: "pending",
      accepted_freelancer: null,
      style_guide: {},
      project_id: null,
      created: new Date().toISOString().replace("T", " ").slice(0, 19),
    });

    writeStore(store);
  },

  async acceptForFreelancer(freelancerUserId, requestId) {
    const store = readStore();
    const req = store.requests.find((r) => String(r.id) === String(requestId));
    if (!req || req.status === "accepted") {
      return false;
    }

    const freelancer = store.users.find(
      (u) => Number(u.id) === Number(freelancerUserId),
    );
    if (!freelancer) return false;

    req.status = "accepted";
    req.developer_id = freelancer.id;
    req.developer_name = freelancer.name;
    req.accepted_freelancer = {
      id: String(freelancer.id),
      name: freelancer.name,
    };

    // Also create the active project in store.projects
    if (!req.project_id) {
      const newProjectId = nextId(store.projects);
      store.projects.push({
        id: newProjectId,
        owner_id: freelancer.id,
        client_id: req.client_id || 1,
        name: req.title || "Client Project",
        description: req.purpose || "",
        deadline: "",
        status: "Planning",
        progress: 0,
        archived: 0,
        client_archived: 0,
        client_name: req.client_name || "Client",
      });
      req.project_id = newProjectId;
    }

    writeStore(store);
    return true;
  },

  async saveStyleGuideForClient(clientUserId, requestId, guide) {
    const store = readStore();
    const clientRecord = store.clients.find(
      (c) => Number(c.user_id) === Number(clientUserId),
    );
    const req = store.requests.find(
      (r) =>
        String(r.id) === String(requestId) &&
        (Number(r.client_user_id) === Number(clientUserId) ||
          (clientRecord && Number(r.client_id) === Number(clientRecord.id))),
    );

    if (!req || req.status !== "accepted") {
      return false;
    }

    req.style_guide = guide;
    writeStore(store);
    return true;
  },
};
