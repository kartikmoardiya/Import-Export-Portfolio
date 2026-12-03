import Link from "next/link";
import { RingIcon } from "./RingIcon";
import { Container, btnOutline, btnPrimary } from "./ui";

export function NotFoundContent() {
  return (
    <Container className="grid place-items-center py-24 text-center">
      <RingIcon color="#4A2257" className="size-28" />
      <p className="mt-6 text-sm font-bold uppercase tracking-[0.14em] text-redonion">Error 404</p>
      <h1 className="mt-2 text-4xl text-plum sm:text-5xl">We could not find that page</h1>
      <p className="mt-4 max-w-md text-lg text-dusk">The page may have moved or the product is no longer listed. Try one of these instead.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={btnPrimary}>
          Go to home
        </Link>
        <Link href="/products" className={btnOutline}>
          View products
        </Link>
      </div>
    </Container>
  );
}
