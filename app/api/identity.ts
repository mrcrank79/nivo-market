import { env } from "cloudflare:workers";

export function canonicalEmail(value?: string | null) {
  return (value ?? "").trim().toLowerCase();
}

// Dispatch supplies both identity headers. No database visitor can claim ownership.
export function identity(req: Request) {
  const local = import.meta.env.DEV && !req.headers.has("oai-authenticated-user-id");
  const uid = req.headers.get("oai-authenticated-user-id") || (local ? "local" : "");
  const mail = canonicalEmail(req.headers.get("oai-authenticated-user-email"));
  const owner = canonicalEmail(env.NIVO_OWNER_EMAIL);
  return {
    uid,
    mail,
    isOwner: local || Boolean(uid && mail && owner && mail === owner),
  };
}
