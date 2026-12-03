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
    "The non-profit chamber uniting Odisha's producers, distributors, exhibitors, technicians and artists. Membership, events, news and the industry directory.",

  /** Legal / registration details shown in the footer and About page. */
  registration: {
    type: "", // e.g. "Registered under the Societies Registration Act, 1860"
    number: "", // e.g. "Regd. No. XXXX/2004"
    established: "", // e.g. "1985"
  },

  contact: {
    address: "", // multi-line allowed: use \n
    phone: "", // e.g. "+91 98XXX XXXXX"
    whatsapp: "", // digits only with country code, e.g. "9198XXXXXXXX"
    email: "", // e.g. "office@uccc.in"
    hours: "", // e.g. "Mon–Sat, 10:00 AM – 6:00 PM"
    mapEmbedUrl: "", // Google Maps "Embed a map" src URL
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
};

export const nav = [
  { href: "/about", label: "About" },
  { href: "/leadership", label: "Leadership" },
  { href: "/committee", label: "Committee" },
  { href: "/membership", label: "Membership" },
  { href: "/members", label: "Directory" },
  { href: "/events", label: "Events" },
  { href: "/news", label: "News" },
  { href: "/gallery", label: "Gallery" },
  { href: "/resources", label: "Resources" },
  { href: "/contact", label: "Contact" },
];
