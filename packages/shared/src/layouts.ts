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
export interface LayoutDefinition {
  key: string;
  name: string;
  industry: string;
  type: "B2B" | "B2C";
  description: string;
  styleTags: string[];
  theme: Theme;
  /** Sections that list what the business offers. The AI draft fills them from the owner's services. */
  offerSections?: string[];
  pages: Page[];
}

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
  theme: { primary: "#1f3a5f", accent: "#e0812b", font: "sans", corners: "square" },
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
  theme: { primary: "#111827", accent: "#22c55e", font: "sans", corners: "rounded" },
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
        {
          type: "services",
          id: "about-coaches",
          content: { heading: "Our coaches", intro: "", items: [], placeholder: true },
        },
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

export const LAYOUTS: LayoutDefinition[] = [industrialSupplier, fitnessStudio];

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
