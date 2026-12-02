import type { Metadata } from "next";
import { EnquiryFormPreview } from "@/components/site/EnquiryFormPreview";
import { Reveal } from "@/components/site/Reveal";
import { PageHeader, Section } from "@/components/site/ui";
import { getSiteSettings } from "@/lib/queries";
import { whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact Jay Dwarkesh, exporter of dehydrated onion and garlic from Surat, Gujarat, India. Request a price or samples.",
  alternates: { canonical: "/contact" },
  openGraph: { title: "Contact Us | Jay Dwarkesh", url: "/contact" },
};

const SOON = <span className="text-dusk">Coming soon</span>;

export default async function ContactPage() {
  const s = await getSiteSettings();
  const wa = whatsappLink(s.whatsapp, "Hello Jay Dwarkesh, I have an enquiry.");

  return (
    <>
      <PageHeader title="Contact us" intro="Tell us what you need. We reply with specifications, packing options and a price." crumbs={[{ label: "Contact" }]} />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <h2 className="mb-5 text-2xl text-plum">Our details</h2>
            <dl className="space-y-5">
              <div>
                <dt className="text-sm font-bold uppercase tracking-wider text-redonion">Address</dt>
                <dd className="mt-1 whitespace-pre-line">{s.address || SOON}</dd>
                {s.mapsLink && (
                  <a href={s.mapsLink} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-bold text-plum underline decoration-saffron decoration-2 underline-offset-4">
                    Open in Google Maps
                  </a>
                )}
              </div>
              <div>
                <dt className="text-sm font-bold uppercase tracking-wider text-redonion">Phone</dt>
                <dd className="mt-1">
                  {s.phone ? (
                    <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-plum hover:underline">
                      {s.phone}
                    </a>
                  ) : (
                    SOON
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-bold uppercase tracking-wider text-redonion">Email</dt>
                <dd className="mt-1 break-all">
                  {s.email ? (
                    <a href={`mailto:${s.email}`} className="font-semibold text-plum hover:underline">
                      {s.email}
                    </a>
                  ) : (
                    SOON
                  )}
                </dd>
              </div>
              {wa && (
                <div>
                  <dt className="text-sm font-bold uppercase tracking-wider text-redonion">WhatsApp</dt>
                  <dd className="mt-1">
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="font-semibold text-plum hover:underline">
                      Chat with us
                    </a>
                  </dd>
                </div>
              )}
              {s.gstNo && (
                <div>
                  <dt className="text-sm font-bold uppercase tracking-wider text-redonion">GST number</dt>
                  <dd className="tabular mt-1">{s.gstNo}</dd>
                </div>
              )}
              {s.iecNo && (
                <div>
                  <dt className="text-sm font-bold uppercase tracking-wider text-redonion">IEC number</dt>
                  <dd className="tabular mt-1">{s.iecNo}</dd>
                </div>
              )}
            </dl>
          </Reveal>
          <Reveal delay={0.1}>
            <EnquiryFormPreview />
          </Reveal>
        </div>
      </Section>
    </>
  );
}
