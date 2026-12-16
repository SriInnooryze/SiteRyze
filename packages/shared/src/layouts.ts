import { defaultFormFields } from "./formFields";
import type { Page, SiteContent, Theme } from "./sections";

/**
 * A Layout is an industry recipe: which pages, which sections, in which order.
 * Stored as data in the Layout table (seeded from this file), so adding a new
 * layout needs no code change.
 *
 * Starter content is deliberately generic and marked `placeholder: true`.
 * Facts (clients, certifications, prices, results) are never pre-filled.
 * `{{businessName}}` is replaced when a site is created.
 */
/**
 * A "direction" is one ready-made look for a layout: colours, font, corners and
 * the writing tone the AI draft starts with. Owners pick one when they create a
 * site (step 2 of the brief's journey) and can change all of it later.
 */
export interface StyleDirection {
  key: string;
  name: string;
  description: string;
  tone: "professional" | "friendly" | "bold";
  theme: Theme;
}

export interface LayoutDefinition {
  key: string;
  name: string;
  industry: string;
  type: "B2B" | "B2C";
  description: string;
  styleTags: string[];
  /** The first direction's theme. Kept for sites and tools that predate directions. */
  theme: Theme;
  /** 2 or 3 looks to choose from. The first is the default. */
  directions: StyleDirection[];
  /** Sections that list what the business offers. The AI draft fills them from the owner's services. */
  offerSections?: string[];
  pages: Page[];
}

const dir = (
  key: string,
  name: string,
  description: string,
  tone: StyleDirection["tone"],
  primary: string,
  accent: string,
  font: Theme["font"],
  corners: Theme["corners"],
  hero: NonNullable<Theme["hero"]>,
): StyleDirection => ({
  key,
  name,
  description,
  tone,
  theme: { primary, accent, font, corners, hero },
});

/** Starter sections. Everything is `placeholder: true`: hidden on the live site until the owner edits it. */
const hero = (text: string, buttonText: string) => ({
  type: "hero" as const,
  id: "home-hero",
  content: { title: "{{businessName}}", text, buttonText, imageId: null, placeholder: true },
});
const cards = (id: string, heading: string, intro: string) => ({ type: "services" as const, id, content: { heading, intro, items: [], placeholder: true } });
const about = (heading: string, text: string) => ({ type: "about" as const, id: "about-story", content: { heading, text, highlights: [], placeholder: true } });
const team = (id: string, heading: string, intro: string) => ({ type: "team" as const, id, content: { heading, intro, people: [], placeholder: true } });
const steps = (id: string, heading: string, intro: string) => ({ type: "steps" as const, id, content: { heading, intro, items: [], placeholder: true } });
const gallery = (id: string, heading: string) => ({ type: "gallery" as const, id, content: { heading, images: [], placeholder: true } });
const quotes = (id: string, heading: string) => ({ type: "testimonials" as const, id, content: { heading, items: [], placeholder: true } });
const faq = (id: string) => ({ type: "faq" as const, id, content: { heading: "Frequently asked questions", intro: "", items: [], placeholder: true } });
const prices = (id: string, heading: string, intro: string) => ({ type: "pricing" as const, id, content: { heading, intro, plans: [], placeholder: true } });
const numbers = (id: string) => ({ type: "stats" as const, id, content: { heading: "", items: [], placeholder: true } });
const cta = (id: string, heading: string, text: string, buttonText: string) => ({
  type: "cta" as const,
  id,
  content: { heading, text, buttonText, buttonPage: "/contact", placeholder: true },
});
const location = (id: string, heading: string) => ({ type: "location" as const, id, content: { heading, address: "", phone: "", email: "", hours: [], placeholder: true } });
const page = (slug: string, title: string, seoTitle: string, sections: Page["sections"]): Page => ({ slug, title, seo: { title: seoTitle, description: "" }, sections });

const enquiry = (id: string, heading: string, text: string, buttonText: string) => ({
  type: "enquiryForm" as const,
  id,
  content: {
    heading,
    text,
    fields: defaultFormFields(),
    buttonText,
  },
});

export const industrialSupplier: LayoutDefinition = {
  key: "industrial-supplier",
  name: "Industrial supplier",
  industry: "manufacturing",
  type: "B2B",
  description: "Capabilities, sectors served and a quote request form for equipment and parts suppliers.",
  styleTags: ["solid", "technical", "trustworthy"],
  theme: { primary: "#1f3a5f", accent: "#e0812b", font: "sans", corners: "square", hero: "photo" },
  directions: [
    dir("steel", "Steel & copper", "Navy with a warm copper accent. Solid and dependable.", "professional", "#1f3a5f", "#e0812b", "sans", "square", "photo"),
    dir("hi-vis", "Graphite & hi-vis", "Near-black with safety yellow. Strong and direct.", "bold", "#1c1f24", "#e5a50a", "sans", "square", "band"),
    dir("clean", "Clean engineering", "Bright blue and teal with soft corners. Modern and open.", "friendly", "#0b5cad", "#0d9488", "sans", "rounded", "split"),
  ],
  offerSections: ["home-capabilities", "products-range"],
  pages: [
    {
      slug: "/",
      title: "Home",
      seo: { title: "{{businessName}}", description: "" },
      sections: [
        {
          type: "hero",
          id: "home-hero",
          content: {
            title: "{{businessName}}",
            text: "Describe what you supply and who you supply it to.",
            buttonText: "Request a quote",
            imageId: null,
            placeholder: true,
          },
        },
        {
          type: "services",
          id: "home-capabilities",
          content: {
            heading: "Capabilities",
            intro: "List the products and services you provide.",
            items: [],
            placeholder: true,
          },
        },
        enquiry("home-enquiry", "Request a quote", "Tell us what you need and we will get back to you.", "Send enquiry"),
      ],
    },
    {
      slug: "/about",
      title: "About",
      seo: { title: "About {{businessName}}", description: "" },
      sections: [
        {
          type: "about",
          id: "about-story",
          content: { heading: "About us", text: "Add your company history and what makes you different.", highlights: [], placeholder: true },
        },
        {
          type: "services",
          id: "about-sectors",
          content: { heading: "Sectors we serve", intro: "", items: [], placeholder: true },
        },
      ],
    },
    {
      slug: "/products",
      title: "Products",
      seo: { title: "Products | {{businessName}}", description: "" },
      sections: [
        {
          type: "services",
          id: "products-range",
          content: { heading: "Product range", intro: "Add your main product lines.", items: [], placeholder: true },
        },
        {
          type: "gallery",
          id: "products-gallery",
          content: { heading: "Our work", images: [], placeholder: true },
        },
      ],
    },
    {
      slug: "/contact",
      title: "Contact",
      seo: { title: "Contact {{businessName}}", description: "" },
      sections: [enquiry("contact-enquiry", "Contact us", "Send us your requirements.", "Send enquiry")],
    },
  ],
};

export const fitnessStudio: LayoutDefinition = {
  key: "fitness-studio",
  name: "Fitness studio",
  industry: "fitness",
  type: "B2C",
  description: "Classes, coaches, gallery and a membership enquiry form for studios and gyms.",
  styleTags: ["energetic", "bold", "friendly"],
  theme: { primary: "#111827", accent: "#22c55e", font: "sans", corners: "rounded", hero: "photo" },
  directions: [
    dir("night", "Night & neon", "Black with electric green. High energy.", "bold", "#111827", "#22c55e", "sans", "rounded", "photo"),
    dir("sunrise", "Sunrise", "Deep red-brown with orange. Warm and motivating.", "friendly", "#7c2d12", "#f97316", "sans", "rounded", "band"),
    dir("calm", "Calm studio", "Forest green with sand and a serif font. Suits yoga and wellness.", "friendly", "#1f4037", "#c08552", "serif", "rounded", "split"),
  ],
  offerSections: ["home-classes", "classes-timetable"],
  pages: [
    {
      slug: "/",
      title: "Home",
      seo: { title: "{{businessName}}", description: "" },
      sections: [
        {
          type: "hero",
          id: "home-hero",
          content: {
            title: "{{businessName}}",
            text: "Describe your studio and who your classes are for.",
            buttonText: "Book a free visit",
            imageId: null,
            placeholder: true,
          },
        },
        {
          type: "services",
          id: "home-classes",
          content: { heading: "Classes", intro: "List the classes you run.", items: [], placeholder: true },
        },
        {
          type: "gallery",
          id: "home-gallery",
          content: { heading: "Inside the studio", images: [], placeholder: true },
        },
        enquiry("home-enquiry", "Membership enquiry", "Ask about memberships and trial classes.", "Send enquiry"),
      ],
    },
    {
      slug: "/about",
      title: "About",
      seo: { title: "About {{businessName}}", description: "" },
      sections: [
        {
          type: "about",
          id: "about-story",
          content: { heading: "Our story", text: "Add how the studio started and what you believe in.", highlights: [], placeholder: true },
        },
        // Photos, names and roles of the coaches.
        team("about-coaches", "Our coaches", "The people who will coach you."),
      ],
    },
    {
      slug: "/classes",
      title: "Classes",
      seo: { title: "Classes | {{businessName}}", description: "" },
      sections: [
        {
          type: "services",
          id: "classes-timetable",
          content: { heading: "Class timetable", intro: "Add class names, days and times.", items: [], placeholder: true },
        },
      ],
    },
    {
      slug: "/contact",
      title: "Contact",
      seo: { title: "Contact {{businessName}}", description: "" },
      sections: [enquiry("contact-enquiry", "Get in touch", "Questions about classes or memberships?", "Send enquiry")],
    },
  ],
};

export const engineeringServices: LayoutDefinition = {
  key: "engineering-services",
  name: "Engineering services",
  industry: "engineering",
  type: "B2B",
  description: "Solutions, projects and your way of working, for engineering and technical service firms.",
  styleTags: ["precise", "technical", "capable"],
  theme: { primary: "#0f3057", accent: "#0891b2", font: "sans", corners: "square", hero: "split" },
  directions: [
    dir("blueprint", "Blueprint", "Deep blue with cyan. Technical and precise.", "professional", "#0f3057", "#0891b2", "sans", "square", "split"),
    dir("precision", "Precision red", "Charcoal with a sharp red accent. Confident.", "bold", "#262626", "#dc2626", "sans", "square", "photo"),
    dir("earth", "Earth & steel", "Slate with sage green and soft corners. Calm and grounded.", "professional", "#2f3e46", "#52796f", "sans", "rounded", "band"),
  ],
  offerSections: ["home-solutions", "solutions-list"],
  pages: [
    page("/", "Home", "{{businessName}}", [
      hero("Describe the engineering problems you solve and for whom.", "Discuss your project"),
      cards("home-solutions", "Solutions", "List the services and solutions you deliver."),
      steps("home-process", "How we work", "Add the steps of a typical project, from first call to handover."),
      numbers("home-numbers"),
      cta("home-cta", "Have a project in mind?", "Tell us what you need and we'll get back to you.", "Contact us"),
    ]),
    page("/about", "About", "About {{businessName}}", [
      about("About us", "Add your company history, your expertise and what makes you different."),
      team("about-team", "Our engineers", "Add the people customers will work with."),
      cards("about-sectors", "Industries we serve", ""),
    ]),
    page("/solutions", "Solutions", "Solutions | {{businessName}}", [
      cards("solutions-list", "Our solutions", "Add each solution with a short description."),
      cards("solutions-projects", "Projects", "Add real projects you have completed: client type, what you did, the result."),
      gallery("solutions-gallery", "Project photos"),
    ]),
    page("/contact", "Contact", "Contact {{businessName}}", [
      enquiry("contact-enquiry", "Discuss your project", "Send us your requirements and drawings and we will get back to you.", "Send enquiry"),
      location("contact-location", "Office"),
    ]),
  ],
};

export const consultingIt: LayoutDefinition = {
  key: "consulting-it",
  name: "Consulting / IT",
  industry: "consulting",
  type: "B2B",
  description: "Services, industries, case studies and your approach, for consultants and IT firms.",
  styleTags: ["modern", "expert", "clear"],
  theme: { primary: "#1e293b", accent: "#6366f1", font: "sans", corners: "rounded", hero: "split" },
  directions: [
    dir("trust", "Slate & indigo", "Dark slate with indigo. Calm and expert.", "professional", "#1e293b", "#6366f1", "sans", "rounded", "split"),
    dir("tech", "Midnight & cyan", "Midnight blue with bright cyan. Modern tech.", "bold", "#0f172a", "#0891b2", "sans", "rounded", "band"),
    dir("classic", "Classic advisory", "Charcoal with amber and a serif font. Established and formal.", "professional", "#1f2937", "#b45309", "serif", "square", "split"),
  ],
  offerSections: ["home-services", "services-list"],
  pages: [
    page("/", "Home", "{{businessName}}", [
      hero("Describe what you help clients achieve and who you work with.", "Book a consultation"),
      cards("home-services", "Services", "List the services you offer."),
      cards("home-industries", "Industries we work with", ""),
      steps("home-approach", "Our approach", "Add the steps of how you work with a new client."),
      cta("home-cta", "Let's talk about your goals", "Tell us where you are and where you want to be.", "Get in touch"),
    ]),
    page("/about", "About", "About {{businessName}}", [
      about("About us", "Add your story, your expertise and how you work."),
      team("about-team", "Our team", "Add your consultants and specialists."),
      quotes("about-testimonials", "What clients say"),
    ]),
    page("/services", "Services", "Services | {{businessName}}", [
      cards("services-list", "What we do", "Add each service with a short description."),
      cards("services-case-studies", "Case studies", "Add real client work: the challenge, what you did, the result."),
      faq("services-faq"),
    ]),
    page("/contact", "Contact", "Contact {{businessName}}", [
      enquiry("contact-enquiry", "Book a consultation", "Tell us about your project and we'll suggest a time to talk.", "Send enquiry"),
      location("contact-location", "Office"),
    ]),
  ],
};

export const trainingEducation: LayoutDefinition = {
  key: "training-education",
  name: "Training / education",
  industry: "education",
  type: "B2C",
  description: "Courses, trainers, batch timings and fees, for training centres, tutors and academies.",
  styleTags: ["bright", "encouraging", "clear"],
  theme: { primary: "#1d4ed8", accent: "#eab308", font: "sans", corners: "rounded", hero: "band" },
  directions: [
    dir("bright", "Bright campus", "Blue with sunny yellow. Encouraging and friendly.", "friendly", "#1d4ed8", "#eab308", "sans", "rounded", "band"),
    dir("academic", "Academic", "Navy with gold and a serif font. Serious and trusted.", "professional", "#14213d", "#d08c10", "serif", "square", "split"),
    dir("fresh", "Fresh green", "Deep green with amber. Calm and welcoming.", "friendly", "#065f46", "#f59e0b", "sans", "rounded", "photo"),
  ],
  offerSections: ["home-courses", "courses-list"],
  pages: [
    page("/", "Home", "{{businessName}}", [
      hero("Describe what you teach and who your courses are for.", "Enquire about courses"),
      cards("home-courses", "Courses", "List the courses you run."),
      steps("home-join", "How to join", "Add the steps to enrol, e.g. enquire, attend a demo class, start."),
      quotes("home-testimonials", "What students say"),
      cta("home-cta", "Ready to start learning?", "Ask about the next batch.", "Enquire now"),
    ]),
    page("/about", "About", "About {{businessName}}", [
      about("About us", "Add how you started, how you teach and what students get."),
      team("about-trainers", "Our trainers", "Add your trainers and their experience."),
      numbers("about-numbers"),
    ]),
    page("/courses", "Courses", "Courses | {{businessName}}", [
      cards("courses-list", "All courses", "Add each course with its length and who it is for."),
      cards("courses-timings", "Batch timings", "Add batch days and times."),
      prices("courses-fees", "Fees", "Add your course fees."),
      faq("courses-faq"),
    ]),
    page("/contact", "Contact", "Contact {{businessName}}", [
      enquiry("contact-enquiry", "Course enquiry", "Ask about courses, batches and fees.", "Send enquiry"),
      location("contact-location", "Visit us"),
    ]),
  ],
};

export const salonLocalServices: LayoutDefinition = {
  key: "salon-local-services",
  name: "Salon / local services",
  industry: "local-services",
  type: "B2C",
  description: "Services with prices, gallery, team and location, for salons, spas and local service businesses.",
  styleTags: ["warm", "stylish", "local"],
  theme: { primary: "#4a1d3f", accent: "#ec4899", font: "serif", corners: "rounded", hero: "split" },
  directions: [
    dir("blush", "Plum & blush", "Plum with pink and a serif font. Warm and stylish.", "friendly", "#4a1d3f", "#ec4899", "serif", "rounded", "split"),
    dir("noir", "Noir & gold", "Black with gold. Premium and elegant.", "bold", "#18181b", "#c9a227", "serif", "square", "photo"),
    dir("fresh", "Fresh & local", "Teal with orange. Clean and approachable, for home and local services.", "friendly", "#0e7490", "#f97316", "sans", "rounded", "band"),
  ],
  offerSections: ["home-services", "services-list"],
  pages: [
    page("/", "Home", "{{businessName}}", [
      hero("Describe your services and the area you serve.", "Book an appointment"),
      cards("home-services", "Our services", "List the services you offer."),
      gallery("home-gallery", "Our work"),
      quotes("home-testimonials", "What customers say"),
      cta("home-cta", "Book your visit", "Call or send us a message to book.", "Book now"),
    ]),
    page("/about", "About", "About {{businessName}}", [
      about("About us", "Add your story and what customers can expect."),
      team("about-team", "Meet the team", "Add your stylists or technicians."),
    ]),
    page("/services", "Services", "Services | {{businessName}}", [
      cards("services-list", "Services", "Add each service with a short description."),
      prices("services-prices", "Prices", "Add your prices or packages."),
      faq("services-faq"),
    ]),
    page("/contact", "Contact", "Contact {{businessName}}", [
      location("contact-location", "Find us"),
      enquiry("contact-enquiry", "Book an appointment", "Tell us what you would like and when.", "Send request"),
    ]),
  ],
};

export const LAYOUTS: LayoutDefinition[] = [industrialSupplier, engineeringServices, consultingIt, fitnessStudio, trainingEducation, salonLocalServices];

/** The direction an owner picked, or the layout's first one. */
export function directionFor(layout: Pick<LayoutDefinition, "directions">, key?: string | null): StyleDirection | null {
  const list = layout.directions ?? [];
  return list.find((d) => d.key === key) ?? list[0] ?? null;
}

/** Copies a layout's pages and fills in the business name. */
export function buildInitialContent(layout: Pick<LayoutDefinition, "pages">, businessName: string): SiteContent {
  const json = JSON.stringify({ pages: layout.pages });
  const safeName = JSON.stringify(businessName).slice(1, -1); // escape quotes for JSON
  return JSON.parse(json.split("{{businessName}}").join(safeName)) as SiteContent;
}

/**
 * Instruction text that early versions of the starter layouts saved as SEO
 * descriptions. It must never reach Google, so it is treated as "not written".
 */
export const STARTER_SEO_TEXT = new Set(["Add a one-line description of what you supply.", "Add a one-line description of your studio."]);

/** Words in a business's own "industry" text that point to each layout. */
const LAYOUT_WORDS: Record<string, string[]> = {
  "industrial-supplier": ["industrial", "manufactur", "supplier", "equipment", "parts", "seal", "pump", "valve", "machin", "wholesale", "distribut", "logistic"],
  "engineering-services": ["engineer", "fabricat", "electrical", "mechanical", "civil", "automation", "install", "maintenance", "contract"],
  "consulting-it": ["consult", "software", "it ", "it services", "tech", "saas", "digital", "agency", "advis", "account", "legal", "professional"],
  "fitness-studio": ["fitness", "gym", "yoga", "pilates", "crossfit", "studio", "wellness", "martial", "dance", "sport"],
  "training-education": ["training", "education", "academy", "coaching", "tuition", "tutor", "school", "course", "institute", "learning", "class"],
  "salon-local-services": ["salon", "spa", "beauty", "hair", "barber", "nail", "makeup", "clean", "plumb", "repair", "pest", "laundry", "home service", "local"],
};

/**
 * The layout that best fits a business, from its type and the industry it typed
 * at sign-up. Returns null when nothing matches, so the dashboard does not label
 * a layout "Recommended" just because it is first in the list.
 */
export function suggestLayoutKey(layouts: { key: string; type: "B2B" | "B2C" }[], business: { type?: string | null; industry?: string | null }): string | null {
  const text = ` ${(business.industry ?? "").toLowerCase()} `;
  if (!text.trim()) return null;
  let best: { key: string; score: number } | null = null;
  for (const l of layouts) {
    const words = LAYOUT_WORDS[l.key] ?? [];
    let score = words.filter((w) => text.includes(w)).length;
    if (score === 0) continue;
    if (l.type === business.type) score += 0.5;
    if (!best || score > best.score) best = { key: l.key, score };
  }
  return best?.key ?? null;
}
