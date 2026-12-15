// Local HTTP contract fixture, NEVER imported by application code or deployed.
// Real PostgreSQL migrations and RLS run here; hosted Supabase Auth is not simulated faithfully.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { testDatabase } from "./database.mjs";

const db = await testDatabase();
const accounts = new Map();
const sessions = new Map();
const tables = new Set([
  "profiles",
  "clients",
  "projects",
  "tasks",
  "messages",
  "freelancer_requests",
  "wireframes",
]);
const rpc = {
  selectable_freelancers: [],
  freelancer_request_summaries: [],
  freelancer_proposals: [],
  create_client_invitation: ["client"],
  claim_client_invitation: ["token"],
  project_message_feed: ["project"],
  accept_freelancer_request: ["request"],
  save_request_style_guide: ["request", "guide"],
};
const scalar = new Set([
  "create_client_invitation",
  "claim_client_invitation",
  "accept_freelancer_request",
  "save_request_style_guide",
]);
const identifier = (name) => {
  if (!/^[a-z_]+$/.test(name))
    throw new Error("Unsupported fixture identifier");
  return '"' + name + '"';
};
const authUser = (account) => ({
  id: account.id,
  email: account.email,
  aud: "authenticated",
  role: "authenticated",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: account.metadata,
  created_at: new Date().toISOString(),
});
function session(account) {
  const payload = {
    sub: account.id,
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000),
    aud: "authenticated",
    role: "authenticated",
    session_id: randomUUID(),
  };
  const token = [
    Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url"),
    Buffer.from(JSON.stringify(payload)).toString("base64url"),
    "local-test-only-signature",
  ].join(".");
  sessions.set(token, account);
  return {
    access_token: token,
    refresh_token: randomUUID(),
    expires_in: 3600,
    expires_at: payload.exp,
    token_type: "bearer",
    user: authUser(account),
  };
}
async function handle(req, res) {
  const url = new URL(req.url, "http://127.0.0.1:5190");
  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  const account = sessions.get(
    req.headers.authorization?.replace(/^Bearer /i, ""),
  );
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length
    ? JSON.parse(Buffer.concat(chunks).toString())
    : {};
  if (url.pathname === "/health") return send(200, { ok: true });
  if (url.pathname === "/auth/v1/signup") {
    if (accounts.has(body.email))
      return send(422, {
        code: "user_already_exists",
        message: "Account exists",
      });
    const created = {
      id: randomUUID(),
      email: body.email,
      password: body.password,
      metadata: body.data,
    };
    await db.exec("reset role");
    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",
      [created.id, created.email, JSON.stringify(created.metadata)],
    );
    accounts.set(created.email, created);
    return send(200, session(created));
  }
  if (url.pathname === "/auth/v1/token") {
    const found = accounts.get(body.email);
    return found && found.password === body.password
      ? send(200, session(found))
      : send(400, {
          code: "invalid_credentials",
          message: "Invalid login credentials",
        });
  }
  if (url.pathname === "/auth/v1/user")
    return account
      ? send(200, authUser(account))
      : send(401, { code: "bad_jwt", message: "Not signed in" });
  if (url.pathname === "/auth/v1/logout") {
    sessions.delete(req.headers.authorization?.replace(/^Bearer /i, ""));
    return send(200, {});
  }
  if (!url.pathname.startsWith("/rest/v1/"))
    return send(404, { message: "Unknown fixture endpoint" });
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    account?.id ?? "",
  ]);
  await db.exec(account ? "set role authenticated" : "set role anon");
  try {
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const fn = url.pathname.split("/").pop();
      if (!(fn in rpc))
        return send(404, {
          code: "PGRST202",
          message: "Function not in fixture",
        });
      const args = rpc[fn];
      const placeholders = args.map((_, i) => "$" + (i + 1)).join(",");
      const values = args.map((name) =>
        typeof body[name] === "object"
          ? JSON.stringify(body[name])
          : body[name],
      );
      const query = scalar.has(fn)
        ? `select public.${fn}(${placeholders}) as value`
        : `select * from public.${fn}(${placeholders})`;
      const result = await db.query(query, values);
      return send(200, scalar.has(fn) ? result.rows[0].value : result.rows);
    }
    const table = url.pathname.split("/").pop();
    if (!tables.has(table)) return send(404, { message: "Unknown table" });
    const params = [];
    const filters = [];
    for (const [key, value] of url.searchParams) {
      if (["select", "order", "on_conflict", "limit"].includes(key)) continue;
      if (!value.startsWith("eq."))
        throw new Error("Unsupported fixture filter");
      params.push(value.slice(3));
      filters.push(`${identifier(key)} = $${params.length}`);
    }
    const where = filters.length ? " where " + filters.join(" and ") : "";
    let query;
    if (req.method === "GET")
      query = `select * from public.${identifier(table)}${where}`;
    else if (req.method === "POST") {
      const columns = Object.keys(body);
      const offset = params.length;
      params.push(
        ...Object.values(body).map((v) =>
          typeof v === "object" && v !== null ? JSON.stringify(v) : v,
        ),
      );
      query = `insert into public.${identifier(table)} (${columns.map(identifier)}) values (${columns.map((_, i) => "$" + (offset + i + 1))})`;
      if (req.headers.prefer?.includes("resolution=ignore-duplicates"))
        query += " on conflict do nothing";
      query += " returning *";
    } else if (req.method === "PATCH") {
      const offset = params.length;
      const columns = Object.keys(body);
      params.push(...Object.values(body));
      query = `update public.${identifier(table)} set ${columns.map((c, i) => `${identifier(c)}=$${offset + i + 1}`).join(",")}${where} returning *`;
    } else if (req.method === "DELETE")
      query = `delete from public.${identifier(table)}${where} returning *`;
    else return send(405, {});
    let rows = (await db.query(query, params)).rows;
    const select = url.searchParams.get("select") ?? "*";
    if (table === "projects" && select.includes("clients(")) {
      for (const row of rows)
        row.clients =
          (
            await db.query(
              "select name,archived from public.clients where id=$1",
              [row.client_id],
            )
          ).rows[0] ?? null;
    }
    if (table === "freelancer_requests" && select.includes("wireframes(")) {
      for (const row of rows)
        row.wireframes = (
          await db.query(
            "select id,name,object_path from public.wireframes where request_id=$1",
            [row.id],
          )
        ).rows;
    }
    // PostgREST returns only requested columns, including for RETURNING (column grants).
    if (select !== "*" && !select.startsWith("*,") && !select.includes("("))
      rows = rows.map((row) =>
        Object.fromEntries(select.split(",").map((key) => [key, row[key]])),
      );
    const single = req.headers.accept?.includes(
      "application/vnd.pgrst.object+json",
    );
    return single
      ? rows.length === 1
        ? send(200, rows[0])
        : send(406, {
            code: "PGRST116",
            details: `The result contains ${rows.length} rows`,
            message: "Cannot coerce result to single object",
          })
      : send(200, rows);
  } catch (error) {
    return send(400, {
      code: error.code ?? "fixture_error",
      message: error.message,
    });
  }
}
// Serialize requests because PostgreSQL connection-level role changes are shared.
let queue = Promise.resolve();
const server = createServer((req, res) => {
  queue = queue
    .then(() => handle(req, res))
    .catch(() => {
      res.writeHead(500);
      res.end('{"message":"Fixture failure"}');
    });
});
server.listen(5190, "127.0.0.1", () =>
  console.log("Local PostgreSQL/Supabase HTTP fixture ready on 5190"),
);
process.on("SIGTERM", () =>
  server.close(() => db.close().then(() => process.exit(0))),
);
