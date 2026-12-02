import Link from "next/link";
import type { PublicCategory, PublicProduct } from "@/lib/queries";
import { sizeSpec, tintFor } from "@/lib/site";
import { Lift } from "./Reveal";
import { RingIcon } from "./RingIcon";
import { SiteImage } from "./SiteImage";

const CARD_SIZES = "(min-width: 1280px) 25vw, (min-width: 768px) 33vw, (min-width: 520px) 50vw, 100vw";

export function ProductCard({ product, priority = false }: { product: PublicProduct; priority?: boolean }) {
  const size = sizeSpec(product.specs);
  return (
    <Lift className="h-full">
      <article className="group relative flex h-full flex-col overflow-hidden rounded-[20px] border border-hairline bg-paper shadow-[0_10px_30px_-18px_rgba(74,34,87,0.35)]">
        <div className="relative aspect-[4/3] overflow-hidden">
          <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105">
            <SiteImage url={product.images[0]?.url} alt={product.name} tintSlug={product.categorySlug} sizes={CARD_SIZES} priority={priority} />
          </div>
          <span className="absolute left-3 top-3 rounded-full bg-paper/95 px-2.5 py-1 text-xs font-bold text-plum">{product.categoryName}</span>
          {size && <span className="absolute right-3 top-3 rounded-full bg-plum px-2.5 py-1 text-xs font-bold text-white">{size}</span>}
        </div>
        <div className="flex flex-1 flex-col p-5">
          <h3 className="text-xl leading-snug text-plum">
            <Link href={`/products/${product.categorySlug}/${product.slug}`} className="after:absolute after:inset-0 after:content-['']">
              {product.name}
            </Link>
          </h3>
          {product.shortDescription && <p className="mt-2 line-clamp-2 text-sm text-dusk">{product.shortDescription}</p>}
          <div className="mt-auto pt-5">
            <Link
              href="/contact"
              className="relative z-10 inline-flex h-11 items-center justify-center rounded-full border-2 border-plum px-5 text-sm font-bold text-plum transition-colors hover:bg-plum hover:text-white"
            >
              Request price
            </Link>
          </div>
        </div>
      </article>
    </Lift>
  );
}

export function CategoryCard({ category }: { category: PublicCategory }) {
  const tint = tintFor(category.slug);
  return (
    <Lift className="h-full">
      <Link
        href={`/products/${category.slug}`}
        className="group relative flex h-full min-h-44 flex-col justify-between overflow-hidden rounded-[20px] border border-hairline p-5"
        style={{ backgroundColor: tint.bg }}
      >
        <RingIcon color={tint.ring} className="pointer-events-none absolute -right-8 -top-8 size-36 transition-transform duration-500 group-hover:scale-110" />
        <span className="relative text-sm font-bold text-plum/80">
          {category.totalProducts} {category.totalProducts === 1 ? "product" : "products"}
        </span>
        <span className="relative flex items-end justify-between gap-3">
          <span className="font-display text-2xl font-semibold leading-tight text-plum">{category.name}</span>
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-plum text-white transition-transform group-hover:translate-x-1">
            →
          </span>
        </span>
      </Link>
    </Lift>
  );
}
