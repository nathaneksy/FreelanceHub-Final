import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("PostgreSQL migrations enforce roles, workspace isolation, internal work, requests and invitations", async () => {
  const db = new PGlite();
  const ids = Array.from(
    { length: 4 },
    (_, i) => `00000000-0000-4000-8000-00000000000${i + 1}`,
  );
  const [owner, other, client, stranger] = ids;
  const as = async (id) => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec("set role authenticated");
  };
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
  create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
  create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
  grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`);
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    const readiness = (
      await db.query(readFileSync("supabase/verify-proposals.sql", "utf8"))
    ).rows[0];
    assert.ok(Object.values(readiness).every((ready) => ready === true));
    for (let i = 0; i < 4; i++)
      await db.query("insert into auth.users values($1,$2,$3)", [
        ids[i],
        `person${i}@example.com`,
        JSON.stringify({
          name: `Person ${i}`,
          role: i < 2 ? "freelancer" : "client",
        }),
      ]);
    // Anonymous users cannot read private data or invoke assignment RPCs.
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from public.projects"),
      (error) => error.code === "42501",
    );
    await assert.rejects(
      db.query("select public.accept_freelancer_request(gen_random_uuid())"),
      (error) => error.code === "42501",
    );
    assert.equal(
      (await db.query("select * from public.selectable_freelancers()")).rows
        .length,
      2,
    );
    await db.exec("reset role");
    // Editable Auth metadata cannot change a previously stored application role.
    await db.query(
      `update auth.users set raw_user_meta_data='{"role":"freelancer"}' where id=$1`,
      [client],
    );
    assert.equal(
      (await db.query("select role from public.profiles where id=$1", [client]))
        .rows[0].role,
      "client",
    );
    const contact = (
      await db.query(
        "insert into public.clients(owner_id,user_id,name,email) values($1,$2,'Contact','person2@example.com') returning id",
        [owner, client],
      )
    ).rows[0].id;
    const project = (
      await db.query(
        "insert into public.projects(owner_id,client_id,name) values($1,$2,'Private project') returning id",
        [owner, contact],
      )
    ).rows[0].id;
    await db.query(
      "insert into public.tasks(project_id,title,visible) values($1,'Public',true),($1,'Internal',false)",
      [project],
    );
    await as(owner);
    for (const column of ["client_id", "name", "description"]) {
      await assert.rejects(
        db.query(`update public.projects set ${column}=${column} where id=$1`, [
          project,
        ]),
        (error) => error.code === "42501",
      );
    }
    assert.equal(
      (
        await db.query(
          "update public.projects set progress=25 where id=$1 returning progress",
          [project],
        )
      ).rows[0].progress,
      25,
    );
    await db.exec("begin");
    const created = await db.query(
      "insert into public.projects(owner_id,client_id,name,description,status,progress,deadline) values($1,$2,'Created through workspace','','Planning',0,null) returning id",
      [owner, contact],
    );
    assert.equal(created.rows.length, 1);
    await db.exec("rollback");
    await as(other);
    await assert.rejects(
      db.query(
        "insert into public.projects(owner_id,client_id,name) values($1,$2,'Foreign client') returning id",
        [other, contact],
      ),
      (error) => error.code === "42501",
    );
    await assert.rejects(
      db.query(
        "insert into public.projects(owner_id,client_id,name) values($1,$2,'Forged owner') returning id",
        [owner, contact],
      ),
      (error) => error.code === "42501",
    );
    await as(client);
    assert.deepEqual(
      (await db.query("select title from public.tasks")).rows.map(
        (r) => r.title,
      ),
      ["Public"],
    );
    await assert.rejects(
      db.query("update public.profiles set role='freelancer' where id=$1", [
        client,
      ]),
    );
    await assert.rejects(
      db.query(
        "insert into public.tasks(project_id,title) values($1,'Injected')",
        [project],
      ),
    );
    await as(other);
    assert.equal(
      (await db.query("select * from public.projects")).rows.length,
      0,
    );
    await as(stranger);
    assert.equal((await db.query("select * from public.tasks")).rows.length, 0);
    await as(client);
    const request = (
      await db.query(
        "insert into public.freelancer_requests(client_id,submission_id,brief,preferred_freelancer_id) values($1,gen_random_uuid(),$3,$2) returning id",
        [
          client,
          owner,
          {
            purpose: "Website",
            audience: "Clients",
            scope: "Booking form and customer portal",
            budgetRange: "USD 2,000–3,000",
            timeline: "Six weeks",
            referenceLinks: "https://example.com/reference",
            projectName: "  Client Portal  ",
            personas: "Returning customers",
            sitemap: "Home, Bookings",
            wireframes: "Show availability first",
            internal: "Not part of the proposal",
          },
        ],
      )
    ).rows[0].id;
    // The idempotency key prevents duplicate rows; callers cannot submit as another client.
    const original = (
      await db.query(
        "select submission_id from public.freelancer_requests where id=$1",
        [request],
      )
    ).rows[0];
    await assert.rejects(
      db.query(
        `insert into public.freelancer_requests(client_id,submission_id,brief) values($1,$2,'{"purpose":"Duplicate","audience":"Clients"}')`,
        [client, original.submission_id],
      ),
      (error) => error.code === "23505",
    );
    await assert.rejects(
      db.query(
        `insert into public.freelancer_requests(client_id,submission_id,brief) values($1,gen_random_uuid(),'{"purpose":"Forged","audience":"Clients"}')`,
        [stranger],
      ),
      (error) => error.code === "42501",
    );
    await as(stranger);
    assert.equal(
      (
        await db.query("select * from public.freelancer_requests where id=$1", [
          request,
        ])
      ).rows.length,
      0,
    );
    await as(owner);
    assert.equal(
      (await db.query("select * from public.freelancer_request_summaries()"))
        .rows.length,
      0,
    );
    assert.equal(
      (await db.query("select * from public.freelancer_proposals()")).rows
        .length,
      0,
    );
    await as(client);
    await db.query(
      "update public.freelancer_requests set ready=true where id=$1",
      [request],
    );
    await as(owner);
    assert.equal(
      (await db.query("select * from public.freelancer_requests")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("select * from public.freelancer_request_summaries()"))
        .rows.length,
      1,
    );
    assert.deepEqual(
      (await db.query("select * from public.freelancer_proposals()")).rows,
      [
        {
          id: request,
          status: "pending",
          project_name: "Client Portal",
          client_name: "Person 2",
          preferred_freelancer_name: "Person 0",
          brief: {
            purpose: "Website",
            audience: "Clients",
            scope: "Booking form and customer portal",
            budgetRange: "USD 2,000–3,000",
            timeline: "Six weeks",
            referenceLinks: "https://example.com/reference",
            personas: "Returning customers",
            sitemap: "Home, Bookings",
            wireframes: "Show availability first",
          },
          wireframe_images: [],
        },
      ],
    );
    // Returning to the client's verified identity sees the persisted brief;
    // another client session cannot read it.
    await as(stranger);
    assert.equal(
      (
        await db.query("select * from public.freelancer_requests where id=$1", [
          request,
        ])
      ).rows.length,
      0,
    );
    await as(client);
    const persisted = (
      await db.query(
        "select brief,status from public.freelancer_requests where id=$1",
        [request],
      )
    ).rows[0];
    assert.equal(persisted.brief.scope, "Booking form and customer portal");
    assert.equal(persisted.status, "pending");
    await as(other);
    assert.equal(
      (await db.query("select * from public.freelancer_proposals()")).rows
        .length,
      0,
    );
    assert.equal(
      (
        await db.query("select public.accept_freelancer_request($1) as ok", [
          request,
        ])
      ).rows[0].ok,
      false,
    );
    await as(owner);
    assert.equal(
      (
        await db.query("select public.accept_freelancer_request($1) as ok", [
          request,
        ])
      ).rows[0].ok,
      true,
    );
    assert.equal(
      (
        await db.query("select public.accept_freelancer_request($1) as ok", [
          request,
        ])
      ).rows[0].ok,
      false,
    );
    assert.equal(
      (await db.query("select * from public.projects")).rows.length,
      2,
    );
    await as(stranger);
    assert.equal(
      (
        await db.query(
          "select public.save_request_style_guide($1,'{}') as ok",
          [request],
        )
      ).rows[0].ok,
      false,
    );
    await as(client);
    assert.deepEqual(
      (
        await db.query(
          "select name, description from public.projects where request_id=$1",
          [request],
        )
      ).rows,
      [{ name: "Client Portal", description: "Website" }],
    );
    assert.equal(
      (
        await db.query(
          'select public.save_request_style_guide($1,\'{"colors":"Blue"}\') as ok',
          [request],
        )
      ).rows[0].ok,
      true,
    );
    await as(owner);
    const unlinked = (
      await db.query(
        "insert into public.clients(owner_id,name,email) values($1,'Invite','person3@example.com') returning id",
        [owner],
      )
    ).rows[0].id;
    const token = (
      await db.query("select public.create_client_invitation($1) as token", [
        unlinked,
      ])
    ).rows[0].token;
    await as(client);
    assert.equal(
      (
        await db.query("select public.claim_client_invitation($1) as ok", [
          token,
        ])
      ).rows[0].ok,
      false,
    );
    await as(stranger);
    assert.equal(
      (
        await db.query("select public.claim_client_invitation($1) as ok", [
          token,
        ])
      ).rows[0].ok,
      true,
    );
    assert.equal(
      (
        await db.query("select public.claim_client_invitation($1) as ok", [
          token,
        ])
      ).rows[0].ok,
      false,
    );
    await as(client);
    const uploadRequest = (
      await db.query(
        'insert into public.freelancer_requests(client_id,submission_id,brief) values($1,gen_random_uuid(),\'{"purpose":"Upload test","audience":"Clients"}\') returning id',
        [client],
      )
    ).rows[0].id;
    await assert.rejects(
      db.query(
        "update public.freelancer_requests set status='accepted',accepted_freelancer_id=$1 where id=$2",
        [owner, uploadRequest],
      ),
    );
    const path = client + "/submission/image.png";
    await db.query(
      "insert into storage.objects(bucket_id,name) values('wireframes',$1)",
      [path],
    );
    await db.query(
      "insert into public.wireframes(request_id,object_path,name) values($1,$2,'image.png')",
      [uploadRequest, path],
    );
    await as(stranger);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into storage.objects(bucket_id,name) values('wireframes',$1)",
        [client + "/forged.png"],
      ),
    );
    await as(owner);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    await as(client);
    await db.query(
      "update public.freelancer_requests set ready=true where id=$1",
      [uploadRequest],
    );
    assert.equal(
      (await db.query("select * from public.freelancer_proposals()")).rows
        .length,
      0,
    );
    await as(owner);
    const {
      rows: [openProposal],
    } = await db.query(
      "select * from public.freelancer_proposals() where id=$1",
      [uploadRequest],
    );
    assert.equal(openProposal.project_name, "Upload test");
    assert.equal(openProposal.status, "pending");
    assert.equal(openProposal.wireframe_images[0].object_path, path);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      1,
    );
    await db.query("select public.accept_freelancer_request($1)", [
      uploadRequest,
    ]);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      1,
    );
    await as(other);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("select * from public.freelancer_proposals()")).rows
        .length,
      0,
    );
    await as(owner);
    await db.query(
      "insert into public.messages(project_id,sender_id,content) values($1,$2,'Owner update')",
      [project, owner],
    );
    await as(client);
    assert.equal(
      (
        await db.query("select name from public.projects where request_id=$1", [
          uploadRequest,
        ])
      ).rows[0].name,
      "Upload test",
    );
    assert.equal(
      (
        await db.query("select * from public.project_message_feed($1)", [
          project,
        ])
      ).rows[0].sender,
      "Person 0",
    );
    await as(stranger);
    assert.equal(
      (
        await db.query("select * from public.project_message_feed($1)", [
          project,
        ])
      ).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
