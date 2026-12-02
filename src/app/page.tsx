import { Suspense } from "react";
import { CategoryList } from "@/components/CategoryList";

// Placeholder home page: proves the public read path (MongoDB -> page) works.
// The final design comes in a later step.
export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-bold text-stone-900">Jay Dwarkesh</h1>
      <p className="mt-2 text-stone-600">Exporter of dehydrated onion and garlic from Surat, India.</p>
      <section className="mt-10">
        <Suspense fallback={<p className="text-stone-500">Loading categories…</p>}>
          <CategoryList />
        </Suspense>
      </section>
    </main>
  );
}
