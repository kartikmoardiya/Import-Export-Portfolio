"use client";

import { Suspense, useState, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { ToastProvider } from "./Toast";
import { VoiceAssistant } from "./voice/VoiceAssistant";

/**
 * Admin frame. Desktop: fixed sidebar. Phone: top bar with a menu button that
 * opens the sidebar as a slide-over. Also hosts the toast provider and the voice assistant.
 */
export function AdminShell({ sidebarFooter, children }: { sidebarFooter: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <ToastProvider>
      <div className="min-h-screen bg-stone-50 md:flex">
        <header className="sticky top-0 z-30 flex items-center justify-between bg-stone-900 px-4 py-3 md:hidden">
          <p className="font-semibold text-white">Jay Dwarkesh Admin</p>
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="rounded-md border border-stone-600 px-3 py-1.5 text-sm text-white"
          >
            {open ? "Close" : "Menu"}
          </button>
        </header>

        {open ? <div className="fixed inset-0 z-20 bg-black/40 md:hidden" onClick={() => setOpen(false)} /> : null}

        <aside
          className={`${open ? "flex" : "hidden"} fixed inset-y-0 left-0 top-[53px] z-30 w-64 flex-col justify-between overflow-y-auto bg-stone-900 p-4 md:static md:flex md:min-h-screen md:w-56 md:shrink-0`}
        >
          <div>
            <p className="mb-6 hidden px-3 text-lg font-semibold text-white md:block">Jay Dwarkesh Admin</p>
            <Suspense fallback={null}>
              <Sidebar onNavigate={() => setOpen(false)} />
            </Suspense>
          </div>
          {sidebarFooter}
        </aside>

        <main className="min-w-0 flex-1 p-4 pb-24 sm:p-6 sm:pb-24 md:p-8 md:pb-24">{children}</main>
      </div>
      <VoiceAssistant />
    </ToastProvider>
  );
}
