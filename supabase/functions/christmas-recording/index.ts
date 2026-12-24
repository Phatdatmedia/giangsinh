import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const publicClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!);
  const adminClient = createClient(url, serviceKey);
  const form = await req.formData();
  const action = String(form.get("action") || "upload");
  if (action === "upload") {
    const video = form.get("video");
    const videoType = video instanceof File ? video.type.split(";")[0].toLowerCase() : "";
    if (!(video instanceof File) || !["video/webm", "video/mp4"].includes(videoType) || video.size < 1 || video.size > 25 * 1024 * 1024) return json({ error: "Invalid video format or size exceeds 25 MB." }, 400);
    const slug = String(form.get("slug") || "my-love").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const extension = videoType === "video/mp4" ? "mp4" : "webm";
    const path = `${slug}/${new Date().toISOString().replaceAll(":", "-")}-${crypto.randomUUID()}.${extension}`;
    const { error } = await adminClient.storage.from("christmas-recordings").upload(path, video, { contentType: videoType, upsert: false });
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  }
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const { data: { user }, error: authError } = await publicClient.auth.getUser(token);
  if (authError || !user) return json({ error: "Admin sign-in required." }, 401);
  if (action === "list") {
    const slug = String(form.get("slug") || "my-love");
    const { data, error } = await adminClient.storage.from("christmas-recordings").list(slug, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
    if (error) return json({ error: error.message }, 500);
    const files = await Promise.all((data || []).filter(item => /\.(webm|mp4)$/i.test(item.name)).map(async item => {
      const path = `${slug}/${item.name}`;
      const { data: signed, error: signError } = await adminClient.storage.from("christmas-recordings").createSignedUrl(path, 300);
      return { name: item.name, created_at: item.created_at, url: signError ? null : signed.signedUrl };
    }));
    return json({ files });
  }
  if (action === "delete") {
    const path = String(form.get("path") || "");
    if (!path.startsWith("my-love/") || !/\.(webm|mp4)$/i.test(path)) return json({ error: "Invalid path." }, 400);
    const { error } = await adminClient.storage.from("christmas-recordings").remove([path]);
    return error ? json({ error: error.message }, 500) : json({ ok: true });
  }
  return json({ error: "Unknown action." }, 400);
});
