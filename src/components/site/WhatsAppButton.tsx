import { getSiteSettings } from "@/lib/queries";
import { whatsappDigits } from "@/lib/site";
import { FloatingWhatsApp } from "./enquiry/EnquiryButtons";

/** Floating WhatsApp button. Renders nothing until a real WhatsApp number is set in admin settings. */
export async function WhatsAppButton() {
  const { whatsapp } = await getSiteSettings();
  return whatsappDigits(whatsapp) ? <FloatingWhatsApp number={whatsapp} /> : null;
}
