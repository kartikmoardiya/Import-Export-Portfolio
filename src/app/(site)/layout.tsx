import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    default: "Jay Dwarkesh | Dehydrated Onion & Garlic Exporter, Surat, India",
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Jay Dwarkesh exports dehydrated white, red and pink onion, toasted and fried onion and dehydrated garlic from Surat, Gujarat, India.",
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
};

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
