import type { SectionType } from "@siteryze/shared";
import { CircleHelp, FileText, Images, LayoutGrid, ListOrdered, Mail, MapPin, Megaphone, MessageSquareQuote, MousePointerClick, Tags, TrendingUp, Users, type LucideIcon } from "lucide-react";

/** How each section type looks in the editor: icon, short name, one-line help. */
export const SECTION_META: Record<SectionType, { icon: LucideIcon; name: string; help: string; tint: string }> = {
  hero: { icon: Megaphone, name: "Banner", help: "Big headline, short pitch and a button", tint: "bg-brand-100 text-brand-700" },
  services: { icon: LayoutGrid, name: "Cards", help: "Services, classes, products or projects", tint: "bg-sky-100 text-sky-700" },
  about: { icon: FileText, name: "About", help: "Your story with key highlights", tint: "bg-emerald-100 text-emerald-700" },
  gallery: { icon: Images, name: "Gallery", help: "A grid of photos with captions", tint: "bg-amber-100 text-amber-700" },
  stats: { icon: TrendingUp, name: "Key numbers", help: "Big figures like years in business", tint: "bg-violet-100 text-violet-700" },
  testimonials: { icon: MessageSquareQuote, name: "Testimonials", help: "Real quotes from your customers", tint: "bg-pink-100 text-pink-700" },
  pricing: { icon: Tags, name: "Pricing", help: "Plans or packages side by side", tint: "bg-teal-100 text-teal-700" },
  faq: { icon: CircleHelp, name: "FAQ", help: "Questions with answers that open up", tint: "bg-indigo-100 text-indigo-700" },
  cta: { icon: MousePointerClick, name: "Call to action", help: "A bold strip with one button", tint: "bg-orange-100 text-orange-700" },
  location: { icon: MapPin, name: "Location & hours", help: "Address, contact and opening times", tint: "bg-lime-100 text-lime-700" },
  team: { icon: Users, name: "Team", help: "Photos, names and roles of your people", tint: "bg-rose-100 text-rose-700" },
  steps: { icon: ListOrdered, name: "Process steps", help: "How working with you goes, step by step", tint: "bg-cyan-100 text-cyan-700" },
  enquiryForm: { icon: Mail, name: "Enquiry form", help: "Let visitors contact you", tint: "bg-fuchsia-100 text-fuchsia-700" },
};
