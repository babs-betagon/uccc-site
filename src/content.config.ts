import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

/**
 * All site content lives in src/content/.
 * Lists are JSON files (one object per entry); events & news are Markdown files.
 * Empty lists are fine — sections hide themselves or show a tidy "coming soon" note.
 */

const people = defineCollection({
  loader: file("src/content/people.json"),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      designation: z.string(),
      /** Which body: uccc (apex), ofpa (producers), ofds (distributors) */
      body: z.enum(["uccc", "ofpa", "ofds"]).default("uccc"),
      /** office-bearer = President/VP/Secretary/Jt. Secretary/Treasurer; executive = Executive Committee; co-opted = co-opted/nominated members */
      group: z.enum(["office-bearer", "executive", "co-opted"]),
      order: z.number().default(99),
      photo: image().optional(),
      affiliation: z.string().optional(),
      bio: z.string().optional(),
    }),
});

const membership = defineCollection({
  loader: file("src/content/membership.json"),
  schema: z.object({
    /** uccc | ofpa | ofds */
    body: z.enum(["uccc", "ofpa", "ofds"]),
    name: z.string(),
    voting: z.boolean().optional(),
    summary: z.string(),
    eligibility: z.string().optional(),
    /** Shown as written, e.g. "₹5,000 admission + ₹2,000 / year". Omit to hide. */
    fee: z.string().optional(),
    benefits: z.array(z.string()).default([]),
    order: z.number().default(99),
  }),
});

const members = defineCollection({
  loader: file("src/content/members.json"),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      category: z.string(),
      profession: z.string().optional(),
      company: z.string().optional(),
      city: z.string().optional(),
      membershipNo: z.string().optional(),
      photo: image().optional(),
      website: z.string().url().optional(),
    }),
});

const events = defineCollection({
  loader: glob({ pattern: "**/[^_]*.md", base: "src/content/events" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      endDate: z.coerce.date().optional(),
      time: z.string().optional(),
      venue: z.string().optional(),
      summary: z.string(),
      cover: image().optional(),
      registrationUrl: z.string().url().optional(),
      draft: z.boolean().default(false),
    }),
});

const news = defineCollection({
  loader: glob({ pattern: "**/[^_]*.md", base: "src/content/news" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      summary: z.string(),
      /** News shows on /news; Circular, Election and Notice also show on /notices */
      category: z.enum(["News", "Circular", "Election", "Notice"]).default("News"),
      cover: image().optional(),
      draft: z.boolean().default(false),
    }),
});

const gallery = defineCollection({
  loader: file("src/content/gallery.json"),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date().optional(),
      description: z.string().optional(),
      images: z.array(z.object({ src: image(), alt: z.string() })).min(1),
    }),
});

const resources = defineCollection({
  loader: file("src/content/resources.json"),
  schema: z.object({
    title: z.string(),
    /** e.g. "Circular", "Form", "Bye-laws", "Notice" */
    kind: z.string(),
    date: z.coerce.date().optional(),
    description: z.string().optional(),
    /** Put files in public/docs/ and reference them as "/docs/file.pdf", or use a full URL. */
    href: z.string(),
  }),
});

export const collections = { people, membership, members, events, news, gallery, resources };
