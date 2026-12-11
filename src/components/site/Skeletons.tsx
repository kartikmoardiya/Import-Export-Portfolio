import { Container, Section } from "./ui";

/**
 * Placeholders shown while a catalogue page streams in. They mirror the layout of the real
 * page (title band, card grid, product detail) so the page does not jump when content arrives.
 */

const bar = "animate-pulse rounded-full bg-hairline/80";
const block = "animate-pulse rounded-2xl bg-hairline/60";

/** Same box as `PageHeader`: breadcrumbs, title and intro. */
export function PageHeaderSkeleton() {
  return (
    <div className="border-b border-hairline bg-skin/60">
      <Container className="py-10 sm:py-14">
        <div className={`h-4 w-40 ${bar}`} />
        <div className={`mt-4 h-10 w-2/3 max-w-md sm:h-12 ${bar}`} />
        <div className={`mt-5 h-5 w-full max-w-2xl ${bar}`} />
        <div className={`mt-2 h-5 w-1/2 max-w-xl ${bar}`} />
      </Container>
    </div>
  );
}

/** Same box as `ProductCard`. */
export function ProductCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[20px] border border-hairline bg-paper">
      <div className="aspect-[4/3] animate-pulse bg-hairline/60" />
      <div className="flex flex-1 flex-col p-5">
        <div className={`h-6 w-3/4 ${bar}`} />
        <div className={`mt-3 h-4 w-full ${bar}`} />
        <div className={`mt-2 h-4 w-2/3 ${bar}`} />
        <div className={`mt-6 h-11 w-36 ${bar}`} />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Loading state for `/products/[category]`. */
export function CategoryPageSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading products">
      <PageHeaderSkeleton />
      <Section>
        <ProductGridSkeleton />
      </Section>
    </div>
  );
}

/** Loading state for `/products/[category]/[product]`. */
export function ProductPageSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading product">
      <div className="border-b border-hairline bg-skin/60">
        <Container className="py-5">
          <div className={`h-4 w-64 max-w-full ${bar}`} />
        </Container>
      </div>
      <Section className="!pb-10">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div className={`aspect-[4/3] ${block}`} />
          <div>
            <div className={`h-4 w-32 ${bar}`} />
            <div className={`mt-4 h-9 w-3/4 sm:h-10 ${bar}`} />
            <div className={`mt-6 h-24 w-full ${block}`} />
            <div className="mt-5 flex flex-wrap gap-3">
              <div className={`h-12 w-40 ${bar}`} />
              <div className={`h-12 w-36 ${bar}`} />
            </div>
            <div className={`mt-5 h-4 w-full max-w-md ${bar}`} />
            <div className={`mt-8 h-48 w-full ${block}`} />
          </div>
        </div>
      </Section>
    </div>
  );
}
