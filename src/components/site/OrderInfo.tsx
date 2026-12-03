import { formatQuantity, type Moq } from "@/lib/product-fields";

/** MOQ, pack sizes and packaging. Renders nothing when all three are empty. */
export function OrderInfo({ moq, packSizes, packagingType }: { moq: Moq | null; packSizes: string[]; packagingType: string }) {
  if (!moq && packSizes.length === 0 && !packagingType) return null;
  const term = "text-sm font-bold uppercase tracking-wider text-redonion";
  return (
    <section aria-labelledby="order-info" className="mt-5 rounded-2xl border border-hairline bg-skin/60 p-4 sm:p-5">
      <h2 id="order-info" className="text-lg text-plum">
        Order info
      </h2>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {moq && (
          <div>
            <dt className={term}>Minimum order</dt>
            <dd className="tabular mt-0.5 font-semibold">{formatQuantity(moq.value, moq.unit)}</dd>
          </div>
        )}
        {packSizes.length > 0 && (
          <div>
            <dt className={term}>Pack sizes</dt>
            <dd className="tabular mt-0.5 font-semibold">{packSizes.join(", ")}</dd>
          </div>
        )}
        {packagingType && (
          <div className="sm:col-span-2">
            <dt className={term}>Packaging</dt>
            <dd className="mt-0.5 font-semibold">{packagingType}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
