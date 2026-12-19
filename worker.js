// Coffee Break blog API.
// Anyone can READ posts. Only the owner (signed in with ADMIN_PASSWORD) can WRITE.

const enc = new TextEncoder();
const SESSION_DAYS = 30;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

async function sign(env, msg) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(env.ADMIN_PASSWORD),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function isOwner(req, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const m = /(?:^|; )session=([^;]+)/.exec(req.headers.get("cookie") || "");
  if (!m) return false;
  const [exp, sig] = m[1].split(".");
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  return sig === (await sign(env, exp));
}

const loadPosts = async (env) => JSON.parse((await env.BLOG.get("posts")) || "[]");
const savePosts = (env, posts) => env.BLOG.put("posts", JSON.stringify(posts));

const cleanImages = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((u) => typeof u === "string" && /^\/img\/[\w-]+$/.test(u))
    .slice(0, 12);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    const method = req.method;

    try {
      // ---------- Public (read-only) ----------
      if (p === "/api/posts" && method === "GET") {
        return json(await loadPosts(env));
      }

      if (p.startsWith("/img/") && method === "GET") {
        const { value, metadata } = await env.BLOG.getWithMetadata(
          "img:" + p.slice(5),
          "arrayBuffer"
        );
        if (!value) return new Response("Not found", { status: 404 });
        return new Response(value, {
          headers: {
            "content-type": metadata?.type || "image/jpeg",
            "cache-control": "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
          },
        });
      }

      if (p === "/api/me") return json({ owner: await isOwner(req, env) });

      // ---------- Login / logout ----------
      if (p === "/api/login" && method === "POST") {
        if (!env.ADMIN_PASSWORD)
          return json({ error: "ADMIN_PASSWORD secret is not set yet." }, 500);
        const { password } = await req.json().catch(() => ({}));
        if (password !== env.ADMIN_PASSWORD)
          return json({ error: "Wrong password." }, 401);
        const exp = String(Date.now() + SESSION_DAYS * 864e5);
        const cookie = `session=${exp}.${await sign(env, exp)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}`;
        return json({ ok: true }, 200, { "set-cookie": cookie });
      }

      if (p === "/api/logout" && method === "POST") {
        return json({ ok: true }, 200, {
          "set-cookie": "session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0",
        });
      }

      // ---------- Owner only (everything below) ----------
      if (!(await isOwner(req, env))) return json({ error: "Sign in as owner first." }, 401);

      if (p === "/api/upload" && method === "POST") {
        const type = (req.headers.get("content-type") || "").split(";")[0];
        if (!IMAGE_TYPES.includes(type))
          return json({ error: "Use a JPEG, PNG, WebP or GIF image." }, 400);
        const body = await req.arrayBuffer();
        if (body.byteLength > MAX_IMAGE_BYTES)
          return json({ error: "Image is over 5 MB." }, 413);
        const id = crypto.randomUUID();
        await env.BLOG.put("img:" + id, body, { metadata: { type } });
        return json({ url: "/img/" + id });
      }

      if (p === "/api/posts" && method === "POST") {
        const b = await req.json();
        const title = String(b.title || "").trim().slice(0, 200);
        const text = String(b.body || "").trim().slice(0, 20000);
        if (!title && !text) return json({ error: "Add a title or some text." }, 400);
        const posts = await loadPosts(env);
        const post = {
          id: crypto.randomUUID(),
          title,
          body: text,
          images: cleanImages(b.images),
          date: new Date().toISOString(),
        };
        posts.unshift(post);
        await savePosts(env, posts);
        return json(post, 201);
      }

      const m = /^\/api\/posts\/([\w-]+)$/.exec(p);
      if (m) {
        const posts = await loadPosts(env);
        const i = posts.findIndex((x) => x.id === m[1]);
        if (i < 0) return json({ error: "Post not found." }, 404);

        if (method === "PUT") {
          const b = await req.json();
          const old = posts[i];
          const images = cleanImages(b.images);
          const removed = old.images.filter((u) => !images.includes(u));
          posts[i] = {
            ...old,
            title: String(b.title || "").trim().slice(0, 200),
            body: String(b.body || "").trim().slice(0, 20000),
            images,
            updated: new Date().toISOString(),
          };
          await savePosts(env, posts);
          await Promise.all(removed.map((u) => env.BLOG.delete("img:" + u.slice(5))));
          return json(posts[i]);
        }

        if (method === "DELETE") {
          const [gone] = posts.splice(i, 1);
          await savePosts(env, posts);
          await Promise.all(gone.images.map((u) => env.BLOG.delete("img:" + u.slice(5))));
          return json({ ok: true });
        }
      }

      return json({ error: "Not found." }, 404);
    } catch (e) {
      return json({ error: "Server error: " + e.message }, 500);
    }
  },
};
