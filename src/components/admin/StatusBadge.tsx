import { Badge } from "./ui";

export function StatusBadge({ status }: { status: "new" | "replied" | "closed" }) {
  if (status === "new") return <Badge tone="amber">New</Badge>;
  if (status === "replied") return <Badge tone="green">Replied</Badge>;
  return <Badge>Closed</Badge>;
}
