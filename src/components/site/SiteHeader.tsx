import { getVisibleCategories } from "@/lib/queries";
import { Header, type NavGroup } from "./Header";

export async function SiteHeader() {
  const cats = await getVisibleCategories();
  const groups: NavGroup[] = cats
    .filter((c) => !c.parentId)
    .map((root) => ({
      name: root.name,
      slug: root.slug,
      children: cats.filter((c) => c.parentId === root.id).map((c) => ({ name: c.name, slug: c.slug })),
    }));
  return <Header groups={groups} />;
}
