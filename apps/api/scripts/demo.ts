/**
 * Prepares the two demo businesses the brief asks for, on the LOCAL database only:
 *
 *   A. Apex Hydraulics: an industrial supplier (B2B)
 *   B. Pulse Fitness Studio: a fitness studio (B2C)
 *
 * Each gets an owner login, its business answers already filled in (so the AI draft form
 * is ready for a live run), and a finished, published "ready-made" site to fall back on.
 * Running it again deletes and recreates only these two demo businesses.
 *
 * The businesses are fictional. Their sites contain only what their "owners" told us:
 * testimonials, numbers and prices stay empty and hidden, as for a real owner.
 *
 * Photos come from apps/api/demo-photos/<site address>/ (see the README there):
 * banner.jpg, gallery-1.jpg, gallery-2.jpg..., coach-1.jpg... with captions, coach names and
 * licences in photos.json. Swap in your own files any time and run the reset again.
 *
 *   npm run demo:reset
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LAYOUTS,
  applyDraft,
  buildDraftRequest,
  buildInitialContent,
  directionFor,
  emptyFacts,
  siteContentSchema,
  type BusinessFacts,
  type DraftSlot,
  type SiteContent,
  type SlotKind,
} from "@siteryze/shared";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { upload } from "../src/modules/media/media.service";
import { storage } from "../src/storage";

interface Demo {
  label: string;
  email: string;
  ownerName: string;
  business: { name: string; type: "B2B" | "B2C"; industry: string };
  layoutKey: string;
  directionKey: string;
  /** Address of the ready-made site. */
  subdomain: string;
  /** Address to type when creating the site live in the demo. */
  liveSubdomain: string;
  facts: BusinessFacts;
  /** Wording for the ready-made site, written as the owner would approve it. */
  words: Partial<Record<SlotKind, string>> & { heroTitle: string; heroText: string; aboutText: string };
}

const DEMOS: Demo[] = [
  {
    label: "A. Industrial supplier (B2B)",
    email: "owner@apex-hydraulics.demo.test",
    ownerName: "Arun Kumar",
    business: { name: "Apex Hydraulics", type: "B2B", industry: "Hydraulic seals and pumps" },
    layoutKey: "industrial-supplier",
    directionKey: "steel",
    subdomain: "apex-hydraulics",
    liveSubdomain: "apex-live",
    facts: {
      ...emptyFacts(),
      summary: "We supply hydraulic seals, pumps and cylinder repair for presses, earth-movers and plant machinery.",
      audience: "Plant maintenance teams and machine builders",
      services: [
        { name: "Hydraulic seals", details: "O-rings, rod seals and piston seals in standard and custom sizes" },
        { name: "Hydraulic pumps", details: "Gear and vane pumps for presses and mobile machines" },
        { name: "Cylinder repair", details: "Strip-down, re-seal and pressure testing of hydraulic cylinders" },
        { name: "Custom seal kits", details: "Kits matched to your machine's drawing or a worn sample" },
      ],
      area: "Chennai and the rest of Tamil Nadu",
      difference: "Seals cut to size the same day from a worn sample, so a stopped machine runs again sooner.",
      goal: "quotes",
      tone: "professional",
      contact: { phone: "044 4000 1234", email: "sales@apex-hydraulics.example", address: "Plot 12, Industrial Estate, Ambattur, Chennai" },
    },
    words: {
      heroTitle: "Hydraulic seals, pumps and cylinder repair",
      heroText: "Seals cut to size the same day from a worn sample, plus pumps and cylinder repair for presses, earth-movers and plant machinery in Chennai and across Tamil Nadu.",
      buttonText: "Request a quote",
      sectionIntro: "Parts and repairs that keep presses, earth-movers and plant machinery running.",
      aboutText:
        "Apex Hydraulics supplies hydraulic seals, pumps and cylinder repair to plant maintenance teams and machine builders in Chennai and across Tamil Nadu.\n\nWhen a machine stops, bring us the worn seal. We cut a matching one to size the same day, so your line runs again sooner.",
      formText: "Tell us the part, size or machine. Attach details in the message and we will reply with a quote.",
      ctaHeading: "Machine down? Send us the worn seal.",
      ctaText: "We cut a matching seal to size the same day.",
    },
  },
  {
    label: "B. Fitness studio (B2C)",
    email: "owner@pulse-fitness.demo.test",
    ownerName: "Divya Raman",
    business: { name: "Pulse Fitness Studio", type: "B2C", industry: "Fitness studio" },
    layoutKey: "fitness-studio",
    directionKey: "night",
    subdomain: "pulse-fitness",
    liveSubdomain: "pulse-live",
    facts: {
      ...emptyFacts(),
      summary: "A small fitness studio offering strength, HIIT and yoga classes in small groups with a coach in every session.",
      audience: "Working adults who want to get fit with guidance",
      services: [
        { name: "Strength training", details: "Small-group barbell and dumbbell sessions" },
        { name: "HIIT", details: "Short, high-energy interval classes" },
        { name: "Yoga", details: "Morning and evening yoga for flexibility and recovery" },
        { name: "Personal coaching", details: "One-to-one sessions with a plan made for you" },
      ],
      area: "Anna Nagar, Chennai",
      difference: "Small groups, so the coach can correct your form in every class.",
      goal: "enquiries",
      tone: "friendly",
      contact: { phone: "98400 12345", email: "hello@pulse-fitness.example", address: "2nd Avenue, Anna Nagar, Chennai" },
    },
    words: {
      heroTitle: "Get fit with a coach in every class",
      heroText: "Strength, HIIT and yoga in small groups in Anna Nagar, so your coach can correct your form every session.",
      buttonText: "Ask about membership",
      sectionIntro: "Small-group classes for working adults who want to get fit with guidance.",
      aboutText:
        "Pulse Fitness Studio is a small studio in Anna Nagar, Chennai, for working adults who want to get fit with guidance.\n\nWe keep our groups small, so the coach can correct your form in every class, whether you lift, sweat it out in HIIT or stretch in yoga.",
      formText: "Tell us what you would like to try and when you can come. We will help you pick a class.",
      ctaHeading: "Try a class with us",
      ctaText: "Send us a message and we will help you choose your first class.",
    },
  },
];

/** The ready-made wording, slot by slot; service descriptions are the owner's own notes. */
function write(demo: Demo, slot: DraftSlot): string {
  if (slot.kind === "serviceDescription") return slot.context.ownerNotes ?? "";
  if (slot.kind === "seoTitle") return slot.context.page === "Home" ? `${demo.business.name} | ${demo.facts.area}` : `${slot.context.page} | ${demo.business.name}`;
  if (slot.kind === "seoDescription") return `${demo.facts.summary} ${demo.facts.area}.`.slice(0, 160);
  return demo.words[slot.kind] ?? "";
}

const password = () => randomBytes(9).toString("base64url");

/* ---------- Photos ---------- */

interface PhotoInfo {
  /** Gallery caption, or the banner's description. */
  caption?: string;
  /** Coaches: shown under the photo. */
  name?: string;
  role?: string;
  bio?: string;
  /** Where the photo came from and under which licence; kept with the image as the brief asks. */
  licence?: string;
}

const PHOTO_FILE = /^(banner|gallery-\d+|coach-\d+)\.(jpe?g|png|webp)$/i;
const order = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/** Uploads the folder's photos into the business's media library and puts them on the site. */
async function addPhotos(businessId: string, folder: string, content: SiteContent, notes: string[]): Promise<SiteContent> {
  if (!existsSync(folder)) {
    notes.push(`no photo folder at ${folder}`);
    return content;
  }
  const manifestPath = join(folder, "photos.json");
  const info: Record<string, PhotoInfo> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
  const files = readdirSync(folder).filter((f) => PHOTO_FILE.test(f)).sort(order);

  const ids = new Map<string, string>();
  for (const f of files) {
    const buffer = readFileSync(join(folder, f));
    const media = await upload(businessId, { buffer, originalname: f, size: buffer.length }, info[f]?.licence || undefined);
    ids.set(f, media.id);
  }
  const banner = files.find((f) => f.toLowerCase().startsWith("banner"));
  const gallery = files.filter((f) => f.toLowerCase().startsWith("gallery-"));
  // Coaches are listed in photos.json ("coach-1.jpg": { name, role, bio }); the photo file is optional.
  const coaches = [...new Set([...files, ...Object.keys(info)].filter((f) => /^coach-\d+\./i.test(f)))].sort(order);
  const unnamed = coaches.filter((f) => !info[f]?.name);
  if (unnamed.length) notes.push(`skipped ${unnamed.join(", ")}: add a "name" for each coach in photos.json`);

  const next = structuredClone(content);
  for (const page of next.pages) {
    page.sections = page.sections.map((s) => {
      if (s.type === "hero" && page.slug === "/" && banner) return { ...s, content: { ...s.content, imageId: ids.get(banner)! } };
      if (s.type === "gallery" && gallery.length)
        return { ...s, content: { ...s.content, images: gallery.map((f) => ({ imageId: ids.get(f)!, caption: info[f]?.caption ?? "" })), placeholder: false } };
      if (s.type === "team" && coaches.length > unnamed.length)
        return {
          ...s,
          content: {
            ...s.content,
            people: coaches
              .filter((f) => info[f]?.name)
              .map((f) => ({ name: info[f].name!, role: info[f].role ?? "", bio: info[f].bio ?? "", imageId: ids.get(f) ?? null })),
            placeholder: false,
          },
        };
      return s;
    });
  }
  notes.push(`${files.length} photo${files.length === 1 ? "" : "s"} loaded`);
  return next;
}

/** Deletes a demo business and the image files it uploaded (database rows cascade). */
async function removeBusiness(businessId: string) {
  const media = await prisma.media.findMany({ where: { businessId }, select: { storageKey: true } });
  await prisma.business.delete({ where: { id: businessId } });
  for (const m of media) await storage.remove(m.storageKey);
}

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
    throw new Error("demo:reset only runs against a local database (DATABASE_URL must point at localhost).");
  }
  const photosRoot = fileURLToPath(new URL("../demo-photos/", import.meta.url));
  const rounds = Number(process.env.BCRYPT_ROUNDS ?? 12);
  const logins: string[] = [];

  try {
    for (const demo of DEMOS) {
      // Start clean: remove this demo business (and its sites, enquiries and images) if it exists.
      const old = await prisma.user.findUnique({ where: { email: demo.email }, select: { businessId: true } });
      if (old) await removeBusiness(old.businessId);
      for (const sub of [demo.subdomain, demo.liveSubdomain]) {
        const taken = await prisma.site.findUnique({ where: { subdomain: sub }, select: { id: true } });
        if (taken) throw new Error(`The address "${sub}" belongs to another business. Free it before running the demo reset.`);
      }

      const layout = LAYOUTS.find((l) => l.key === demo.layoutKey);
      if (!layout) throw new Error(`Unknown layout ${demo.layoutKey}`);
      const pass = password();
      const business = await prisma.business.create({
        data: {
          name: demo.business.name,
          type: demo.business.type,
          industry: demo.business.industry,
          details: { facts: demo.facts },
          users: { create: { email: demo.email, name: demo.ownerName, passwordHash: await bcrypt.hash(pass, rounds), role: "OWNER" } },
        },
        select: { id: true, users: { select: { id: true } } },
      });
      const userId = business.users[0].id;

      // The ready-made site: the layout, filled the same way an approved AI draft would be.
      const starter = buildInitialContent(layout, demo.business.name);
      const request = buildDraftRequest(demo.business, starter, demo.facts, layout.offerSections);
      const draft = applyDraft(starter, request, { slots: Object.fromEntries(request.slots.map((s) => [s.key, write(demo, s)])) }, layout.offerSections);
      if (draft.skipped.length) throw new Error(`Ready-made wording was refused by the fact check: ${JSON.stringify(draft.skipped)}`);
      const notes: string[] = [];
      const content = siteContentSchema.parse(await addPhotos(business.id, join(photosRoot, demo.subdomain), draft.content, notes));

      await prisma.$transaction(async (tx) => {
        const site = await tx.site.create({
          data: {
            businessId: business.id,
            name: demo.business.name,
            subdomain: demo.subdomain,
            layoutKey: layout.key,
            theme: directionFor(layout, demo.directionKey)?.theme ?? layout.theme,
            alertEmail: demo.facts.contact.email,
          },
        });
        const version = await tx.siteVersion.create({
          data: { siteId: site.id, businessId: business.id, content, createdById: userId, status: "PUBLISHED", approvedById: userId, approvedAt: new Date() },
        });
        await tx.site.update({ where: { id: site.id }, data: { draftVersionId: version.id, publishedVersionId: version.id } });
      });

      logins.push(
        [
          demo.label,
          `  Business:        ${demo.business.name}`,
          `  Sign in:         ${demo.email}`,
          `  Password:        ${pass}`,
          `  Ready-made site: http://${demo.subdomain}.localhost:3000`,
          `  For the live run, create a site at: ${demo.liveSubdomain}`,
          `  Photos:          ${notes.join("; ")}`,
        ].join("\n"),
      );
    }
  } finally {
    await prisma.$disconnect();
  }

  const file = fileURLToPath(new URL("../.demo-login.txt", import.meta.url));
  writeFileSync(file, `SiteRyze demo logins (local only, recreated by npm run demo:reset)\n\n${logins.join("\n\n")}\n`);
  console.log(logins.map((l) => l.split("\n").filter((x) => !x.includes("Password")).join("\n")).join("\n\n"));
  console.log(`\nDemo ready: 2 businesses, each with a published ready-made site.\nLogins saved to ${file} (not committed to git).`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
