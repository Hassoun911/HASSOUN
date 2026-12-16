import { hassounApiUrl } from "./apiOrigin";

export type SupportMessage = {
  name: string;
  email: string;
  subject: string;
  message: string;
  locale: "en" | "ar";
  appVersion?: string;
  platform?: string;
};

const apiBase = hassounApiUrl;

export async function submitSupportMessage(input: SupportMessage) {
  const response = await fetch(`${apiBase()}/support/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input)
  });

  const payload = await response.json().catch(() => ({})) as { ok?: boolean; error?: string };
  if (!response.ok || !payload.ok) {
    throw new Error(payload.error || `Support request failed (${response.status})`);
  }
  return payload;
}
