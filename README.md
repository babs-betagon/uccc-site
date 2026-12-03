# uccc.in — Utkal Cine Chamber of Commerce

The public website of UCCC, rebuilt as a static site with [Astro](https://astro.build).
It replaces V1 (the Lovable / TanStack Start app in `babs-betagon/ucccodisha`).

- **Fast:** plain HTML with no framework. The home page is about 14 KB (HTML + CSS + JS, gzipped), and the whole site uses about 2.5 KB of JavaScript.
- **Optimised images:** photos are resized automatically and served as AVIF or WebP, sized for each screen.
- **SEO:** canonical URLs, Open Graph and Twitter cards, `sitemap-index.xml`, `robots.txt`, NGO structured data (JSON-LD).
- **Accessible:** skip link, visible focus states, a keyboard-friendly menu, and reduced motion when the visitor's system asks for it.
- **No placeholders:** an empty field or list is simply hidden, so the live site never shows "₹0.00" or "[Placeholder]".

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs static files to dist/
```

## Editing content

| What | Where |
| --- | --- |
| Contact details, registration no., social links, homepage stats, form endpoint | `src/data/site.ts` |
| Office bearers, Executive Committee, advisors | `src/content/people.json` (`group`: `office-bearer` / `executive` / `advisor`) |
| Membership categories, eligibility, fees, benefits | `src/content/membership.json` |
| Member directory | `src/content/members.json` |
| Events | one `.md` file per event in `src/content/events/` (copy `_example.md`) |
| News | one `.md` file per article in `src/content/news/` (copy `_example.md`) |
| Gallery albums | `src/content/gallery.json` (images go next to it, referenced as `./img/...`) |
| Downloads (bye-laws, forms, circulars) | put the PDF in `public/docs/`, list it in `src/content/resources.json` |

Photos for people, members and albums are referenced with a relative path, e.g. `"photo": "./img/president.jpg"`, where the image sits in `src/content/img/`.
The build checks every entry against the schema in `src/content.config.ts` and fails with a clear message if a field is missing or wrong.

Example `people.json` entry:

```json
{ "id": "president", "name": "Full Name", "designation": "President", "group": "office-bearer", "order": 1, "photo": "./img/president.jpg" }
```

## Deploying (GitHub → Vercel → uccc.in)

Every change goes live the same way:

1. **GitHub:** push to `main` on `babs-betagon/uccc-site`.
2. **Vercel:** it builds the site automatically (project `uccc-site`). If the build fails, the live site stays on the last good version.
3. **uccc.in:** the new build goes live within a minute or two. `www.uccc.in` redirects to `uccc.in`.

A branch or pull request other than `main` gets its own preview URL on Vercel, which is a handy way to check changes before merging.

The DNS is managed in Hostinger (hPanel → Domains → uccc.in → DNS):
`@` A → `216.198.79.1` and `64.29.17.1`, `www` CNAME → `9ab86411f897b262.vercel-dns-017.com`.
Redirects, caching and security headers live in `vercel.json`.

## Roadmap

Phase 2 adds the member login, online membership applications and Razorpay payments. These can reuse V1's Supabase schema (in `ucccodisha/supabase/migrations`), added to this site as separate pages.
