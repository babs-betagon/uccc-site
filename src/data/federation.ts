/** Structure of the Chamber, as set out in the UCCC Bye-Laws (§2, §3). */

export const sections = [
  {
    id: "ofpa",
    short: "O.F.P.A.",
    name: "Odisha Film Producers' Association",
    role: "Principal Section — Producers",
    summary: "Represents film and digital content producers. Handles producer membership, title registration and advocacy for producers.",
    href: "/ofpa",
  },
  {
    id: "ofds",
    short: "O.F.D.S.",
    name: "Odisha Film Distributors' Syndicate",
    role: "Principal Section — Distributors",
    summary: "Represents film distributors in Odisha. Handles picture registration, dues recovery and disputes with exhibitors and producers.",
    href: "/ofds",
  },
  {
    id: "exhibitors",
    short: "Exhibitors",
    name: "Theatre Owners / Exhibitors' Section",
    role: "Associate Body",
    summary: "Formerly part of U.C.C.C., now registered as an independent entity and affiliated to the Chamber as an associate body.",
    href: undefined,
  },
];

/** Associations federated under U.C.C.C. (Bye-Laws §3c). */
export const associations = [
  "Film Producers' Association",
  "Film Distributors' Syndicate",
  "Film Exhibitors' Associations",
  "Studio and Cine Equipment Owners' Association",
  "Odisha Motion Pictures Technicians and Workers' Association (O.M.P.T.W.A.)",
  "Film Directors' Association",
  "Cine Artists' Association",
  "Cinematographers' Association",
  "Script and Story Writers' Association",
  "Music Directors' and Lyricists' Association",
  "Playback Singers' Association",
  "Musicians' Association",
  "Editors' Association",
  "Dubbing Artists' Association",
  "Junior Artists' Association",
  "Choreographers' Association",
  "Fight Composers' Association",
  "Film Festival Organizers' Association",
  "Odia Kalakar Swara (Film, Television and Theatre Artists' Association)",
];

/** Aims and objectives (Bye-Laws §5 a–o), lightly condensed. */
export const objectives = [
  "Promote and develop the production and distribution of feature films, non-feature films and emerging audio-visual formats.",
  "Register and regulate titles of feature films, non-feature films, telefilms and web series in all languages.",
  "Settle disputes between members and affiliated members on dues, complaints and other matters.",
  "Facilitate recovery of outstanding dues between members and affiliated members.",
  "Regulate and restrict malpractices in the trade of cinema and allied activities.",
  "Hold annual cultural functions and award ceremonies honouring producers, distributors, directors, artists and technicians — with any surplus going to social welfare or the Chief Minister's Relief Fund.",
  "Convene symposia, workshops and seminars on the film and television industries.",
  "Promote education, training and skills of local artists and technicians.",
  "Establish technical infrastructure — studios, theatres and allied facilities — to advance film-making in Odisha.",
  "Review publicity material and film content in line with India's censorship laws.",
  "Promote and preserve the history, culture and tradition of India through cinema.",
  "Affiliate with national and international bodies to market and promote members' work.",
  "Acquire property needed for the Society's objectives.",
  "Register banners, titles, stories and related intellectual property with national and international authorities.",
  "Organise seminars, conferences, film festivals, film markets and awards in India and abroad.",
];

/** Recurring dates from the Bye-Laws and Section guidelines. */
export const keyDates = [
  { when: "Last day of February", what: "Annual subscription due for all members", ref: "Bye-Laws §8(b)" },
  { when: "31 March", what: "Membership rights forfeited if subscription and late fee are unpaid", ref: "Bye-Laws §8(c)" },
  { when: "30 April (election year)", what: "Last date to apply for voting rights in U.C.C.C. elections", ref: "Bye-Laws §22(d)" },
  { when: "30 June (year before election)", what: "Last date to apply for voting rights in O.F.P.A. / O.F.D.S. elections", ref: "Section guidelines" },
  { when: "Annually", what: "Annual General Body Meeting — notified with at least 21 working days' notice and agenda", ref: "Bye-Laws §19" },
  { when: "Every two years", what: "Election of Office Bearers and Executive Committee", ref: "Bye-Laws §21" },
];
