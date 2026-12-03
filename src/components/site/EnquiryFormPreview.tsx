const field =
  "mt-1.5 block w-full rounded-xl border border-hairline bg-paper px-4 py-3 text-ink placeholder:text-dusk/70 focus:border-plum focus:outline-none";

/**
 * Enquiry form UI only. Sending is built in a later step (enquiry backend), so the
 * submit button is disabled and a "coming soon" note is shown. Nothing is submitted.
 */
export function EnquiryFormPreview() {
  return (
    <form className="grid gap-5 rounded-[24px] border border-hairline bg-paper p-6 sm:p-8" aria-describedby="form-note">
      <h2 className="text-2xl text-plum">Send an enquiry</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-bold text-plum">
          Your name
          <input name="name" autoComplete="name" className={field} placeholder="Full name" />
        </label>
        <label className="text-sm font-bold text-plum">
          Company
          <input name="company" autoComplete="organization" className={field} placeholder="Company name" />
        </label>
        <label className="text-sm font-bold text-plum">
          Country
          <input name="country" autoComplete="country-name" className={field} placeholder="Country" />
        </label>
        <label className="text-sm font-bold text-plum">
          Email
          <input name="email" type="email" autoComplete="email" className={field} placeholder="you@company.com" />
        </label>
        <label className="text-sm font-bold text-plum">
          Phone / WhatsApp
          <input name="phone" type="tel" autoComplete="tel" className={field} placeholder="With country code" />
        </label>
        <label className="text-sm font-bold text-plum">
          Product and quantity
          <input name="product" className={field} placeholder="e.g. Onion powder, 1 x 20 ft container" />
        </label>
      </div>
      <label className="text-sm font-bold text-plum">
        Message
        <textarea name="message" rows={4} className={field} placeholder="Tell us about your requirement" />
      </label>
      <div>
        <button
          type="submit"
          disabled
          className="inline-flex h-12 cursor-not-allowed items-center justify-center rounded-full bg-hairline px-7 font-bold text-dusk"
        >
          Send enquiry
        </button>
        <p id="form-note" className="mt-3 text-sm font-semibold text-dusk">
          Online enquiries are coming soon. Until then, please use the contact details on this page.
        </p>
      </div>
    </form>
  );
}
