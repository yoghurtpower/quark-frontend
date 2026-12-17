const statusLabels: Record<string, string> = {
  active: "Active",
  open: "Open",
  pendingApproval: "Pending approval",
  approved: "Approved",
  rejected: "Rejected",
  inProgress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
  withdrawn: "Withdrawn",
  planned: "Planned",
  drifted: "Drifted",
  failed: "Failed",
};

export function statusLabel(status: string): string {
  return statusLabels[status] ?? status;
}

export function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function toIso(local: string): string | undefined {
  if (!local) return undefined;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function tagsToText(tags?: Record<string, string>): string {
  return Object.entries(tags ?? {})
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
}

export function parseTags(text: string): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const at = trimmed.indexOf("=");
    if (at < 1) throw new Error(`Tag "${trimmed}" must look like key=value.`);
    tags[trimmed.slice(0, at).trim()] = trimmed.slice(at + 1).trim();
  }
  return tags;
}

export function splitList(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}
