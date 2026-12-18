/**
 * Site-wide settings for uccc.in.
 *
 * Anything left empty ("" or []) is simply hidden on the site —
 * there are no placeholders shown to visitors.
 */
export const site = {
  name: "Utkal Cine Chamber of Commerce",
  shortName: "UCCC",
  url: "https://uccc.in",
  tagline: "The Home of Odisha's Film Industry",
  description:
    "The apex body of Odisha's film industry — federating the Odisha Film Producers' Association, the Odisha Film Distributors' Syndicate and 19 affiliated associations. Title registration, membership, dispute resolution and notices.",

  /** Legal / registration details shown in the footer and About page. */
  registration: {
    type: "Registered under the Societies Registration Act, 1860",
    number: "", // e.g. "Regd. No. XXXX/2004"
    established: "", // e.g. "1985"
  },

  contact: {
    address: "27, Biswal Bagicha, Tala Telenga Bazaar\nCuttack – 753009, Odisha", // multi-line allowed: use \n
    phone: "", // e.g. "+91 98XXX XXXXX"
    whatsapp: "", // digits only with country code, e.g. "9198XXXXXXXX"
    email: "", // e.g. "office@uccc.in"
    hours: "", // e.g. "Mon–Sat, 10:00 AM – 6:00 PM"
    mapEmbedUrl: "https://www.google.com/maps?q=Biswal+Bagicha,+Tala+Telenga+Bazaar,+Cuttack+753009&output=embed",
  },

  socials: [
    // { label: "Facebook", href: "https://facebook.com/..." },
    // { label: "Instagram", href: "https://instagram.com/..." },
    // { label: "YouTube", href: "https://youtube.com/@..." },
  ] as { label: string; href: string }[],

  /** Hero counters. The whole strip is hidden until at least one value is filled. */
  stats: [
    { label: "Registered Members", value: "" },
    { label: "Films Supported", value: "" },
    { label: "Partner Studios", value: "" },
    { label: "Years of Service", value: "" },
  ],

  /**
   * Where the contact / membership enquiry form posts to.
   * Leave empty to fall back to opening the visitor's email app (needs contact.email).
   * Works with Web3Forms, Formspree, or a PHP handler on Hostinger.
   */
  formEndpoint: "",

  /** Link to the online / downloadable membership application form, once ready. */
  applicationFormUrl: "",

  /**
   * Online applications backend (Supabase project "uccc-site", Mumbai).
   * Both values are public by design: the endpoint validates everything server-side,
   * and the publishable key grants no direct access to data (RLS, no policies).
   */
  applications: {
    endpoint: "https://zivsvyezesizeoolbpju.supabase.co/functions/v1/applications",
    publishableKey: "sb_publishable_7rzJCefKCuyEWzb74qv0mg_-DTG-MKH",
  },
};
