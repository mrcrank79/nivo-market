declare namespace Cloudflare {
  interface Env {
    NIVO_OWNER_EMAIL?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
