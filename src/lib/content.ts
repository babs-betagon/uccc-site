import { getCollection } from "astro:content";

export const formatDate = (d: Date, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  d.toLocaleDateString("en-IN", { ...opts, timeZone: "Asia/Kolkata" });

const isLive = (e: { data: { draft?: boolean } }) => import.meta.env.DEV || !e.data.draft;

export async function getPeople(group?: "office-bearer" | "executive" | "advisor") {
  const all = await getCollection("people", (p) => !group || p.data.group === group);
  return all.sort((a, b) => a.data.order - b.data.order);
}

export async function getMembershipCategories() {
  return (await getCollection("membership")).sort((a, b) => a.data.order - b.data.order);
}

export async function getNews() {
  return (await getCollection("news", isLive)).sort((a, b) => +b.data.date - +a.data.date);
}

/** Upcoming first (soonest first), then past (most recent first). */
export async function getEvents() {
  const all = await getCollection("events", isLive);
  const now = Date.now();
  const end = (e: (typeof all)[number]) => +(e.data.endDate ?? e.data.date);
  const upcoming = all.filter((e) => end(e) >= now).sort((a, b) => +a.data.date - +b.data.date);
  const past = all.filter((e) => end(e) < now).sort((a, b) => +b.data.date - +a.data.date);
  return { upcoming, past, all: [...upcoming, ...past] };
}

export async function getGallery() {
  return (await getCollection("gallery")).sort((a, b) => +(b.data.date ?? 0) - +(a.data.date ?? 0));
}

export async function getResources() {
  return (await getCollection("resources")).sort((a, b) => +(b.data.date ?? 0) - +(a.data.date ?? 0));
}

export async function getMembers() {
  return (await getCollection("members")).sort((a, b) => a.data.name.localeCompare(b.data.name));
}
