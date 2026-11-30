import { handleIptv } from "./iptv";

// Deliberately excludes production entrypoint, database, cron, and secrets.
export default {
  fetch(request: Request): Response {
    return handleIptv(request);
  }
} satisfies ExportedHandler;
