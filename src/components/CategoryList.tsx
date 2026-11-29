import { connection } from "next/server";
import { getActiveCategoryTree, type CategoryTreeItem } from "@/lib/queries";

/** Lists active categories from MongoDB. Render inside <Suspense>. */
export async function CategoryList() {
  // Read at request time, never during the build.
  await connection();

  let tree: CategoryTreeItem[];
  try {
    tree = await getActiveCategoryTree();
  } catch (error) {
    console.error("Failed to load categories", error);
    return (
      <p className="rounded-md bg-red-50 px-4 py-3 text-red-700">
        Could not load categories. Check MONGODB_URI in .env.local and that the database is reachable.
      </p>
    );
  }

  if (tree.length === 0) {
    return <p className="text-stone-600">No categories yet. Run <code>npm run seed</code>.</p>;
  }

  return (
    <ul className="space-y-6">
      {tree.map((category) => (
        <li key={category.id} className="rounded-lg border border-stone-200 bg-white p-6">
          <h2 className="text-xl font-semibold text-stone-900">{category.name}</h2>
          {category.description && <p className="mt-1 text-stone-600">{category.description}</p>}
          {category.children.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {category.children.map((child) => (
                <li key={child.id} className="rounded-full bg-amber-50 px-3 py-1 text-sm text-amber-900">
                  {child.name}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
