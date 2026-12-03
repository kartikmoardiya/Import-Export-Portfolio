import type { Metadata } from "next";
import { NotFoundContent } from "@/components/site/NotFoundContent";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

// Used when a page calls notFound() (e.g. an unknown product); the site layout already wraps it.
export default function NotFound() {
  return <NotFoundContent />;
}
