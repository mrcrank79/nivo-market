// @ts-nocheck
import { identity } from "../identity";
import { env } from "cloudflare:workers";
export async function POST(req) {
  const { isOwner } = identity(req);
  const type = req.headers.get("content-type");
  if (
    !isOwner ||
    !["image/jpeg", "image/png", "image/webp"].includes(type)
  )
    return new Response(null, { status: 403 });
  const b = await req.arrayBuffer();
  if (b.byteLength > 4500000) return new Response(null, { status: 413 });
  const id = crypto.randomUUID();
  await env.BUCKET.put(id, b, { httpMetadata: { contentType: type } });
  return Response.json({ url: "/api/image?id=" + id });
}
export async function GET(req) {
  const key = new URL(req.url).searchParams.get("id");
  const obj = key && (await env.BUCKET.get(key));
  return obj
    ? new Response(obj.body, {
        headers: {
          "Content-Type": obj.httpMetadata.contentType,
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response(null, { status: 404 });
}
