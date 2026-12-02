import Link from "next/link";
import { cacheLife } from "next/cache";
import { getSiteSettings, getVisibleCategories } from "@/lib/queries";
import { SITE_NAME } from "@/lib/site";
import { BrandMark } from "./BrandMark";
import { Container } from "./ui";

const SOCIALS = [
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
  ["youtube", "YouTube"],
  ["twitter", "X / Twitter"],
] as const;

export async function SiteFooter() {
  "use cache";
  cacheLife("hours");
  const [settings, cats] = await Promise.all([getSiteSettings(), getVisibleCategories()]);
  const links = cats.filter((c) => c.parentId || c.productCount > 0);
  const socials = SOCIALS.filter(([key]) => settings[key]);
  const hasContact = settings.phone || settings.email || settings.address;

  return (
    <footer className="mt-auto bg-deep text-[#e6dcea]">
      <Container className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-9" />
            <span className="font-display text-2xl font-semibold text-white">{SITE_NAME}</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed">
            {settings.tagline || "Exporter of dehydrated onion and garlic products from Surat, Gujarat, India."}
          </p>
          {socials.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {socials.map(([key, label]) => (
                <li key={key}>
                  <a href={settings[key]} target="_blank" rel="noopener noreferrer" className="font-semibold text-saffron underline-offset-4 hover:underline">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Product categories">
          <h2 className="text-lg text-white">Products</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {links.map((c) => (
              <li key={c.id}>
                <Link href={`/products/${c.slug}`} className="hover:text-saffron">
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/products" className="font-semibold text-saffron">
                All products
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Quick links">
          <h2 className="text-lg text-white">Quick links</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {[
              ["/", "Home"],
              ["/about", "About us"],
              ["/why-choose-us", "Why choose us"],
              ["/contact", "Contact"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="hover:text-saffron">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="text-lg text-white">Contact</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {!hasContact && <li>Contact details coming soon. Use the enquiry form on the contact page.</li>}
            {settings.address && <li>{settings.address}</li>}
            {settings.phone && (
              <li>
                <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`} className="hover:text-saffron">
                  {settings.phone}
                </a>
              </li>
            )}
            {settings.email && (
              <li>
                <a href={`mailto:${settings.email}`} className="break-all hover:text-saffron">
                  {settings.email}
                </a>
              </li>
            )}
            {settings.gstNo && <li>GST: {settings.gstNo}</li>}
            {settings.iecNo && <li>IEC: {settings.iecNo}</li>}
          </ul>
        </div>
      </Container>
      <div className="border-t border-white/10">
        <Container className="py-5 text-sm text-[#cdbfd3]">
          © {new Date().getFullYear()} {settings.legalName || SITE_NAME}. All rights reserved.
        </Container>
      </div>
    </footer>
  );
}
