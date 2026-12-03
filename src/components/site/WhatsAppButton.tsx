import { getSiteSettings } from "@/lib/queries";
import { whatsappLink } from "@/lib/site";

/** Floating WhatsApp button. Renders nothing until a real WhatsApp number is set in admin settings. */
export async function WhatsAppButton() {
  const { whatsapp } = await getSiteSettings();
  const href = whatsappLink(whatsapp, "Hello Jay Dwarkesh, I would like to know more about your products.");
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-40 grid size-14 place-items-center rounded-full bg-[#1c7c4a] text-white shadow-[0_10px_24px_-8px_rgba(0,0,0,0.5)] transition-transform hover:scale-105"
    >
      <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden>
        <path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Zm4.9 13.1c-.2.6-1.200 1.100-1.700 1.200-.4.100-1 .1-1.600-.1-.4-.100-.9-.3-1.500-.6-2.700-1.200-4.400-3.900-4.500-4.100-.1-.2-1.100-1.400-1.100-2.700s.7-1.900.9-2.200c.2-.2.5-.3.700-.3h.5c.2 0 .4 0 .6.5l.8 1.900c.1.2.1.4 0 .5l-.4.6c-.1.1-.2.300-.1.500.5.800 1.100 1.500 1.900 2 .8.5 1.400.7 1.700.8.2.1.4.1.5-.1l.7-.9c.2-.2.4-.2.6-.1l1.700.8c.2.1.4.2.4.3.1.200.1.800-.1 1.300Z" />
      </svg>
    </a>
  );
}
