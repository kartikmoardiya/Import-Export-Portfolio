import { Suspense, type ReactNode } from "react";
import { Providers } from "./Providers";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { WhatsAppButton } from "./WhatsAppButton";

/** Header, footer, floating WhatsApp and motion providers around a public page. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="site-root flex min-h-screen flex-1 flex-col">
      <Providers>
        <a
          href="#main"
          className="sr-only z-[60] rounded-full bg-saffron px-4 py-2 font-bold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <Suspense fallback={<div className="h-20" />}>
          <SiteHeader />
        </Suspense>
        <main id="main" className="flex-1">
          {children}
        </main>
        <Suspense fallback={null}>
          <SiteFooter />
        </Suspense>
        <Suspense fallback={null}>
          <WhatsAppButton />
        </Suspense>
      </Providers>
    </div>
  );
}
