import type { SectionType } from "@siteryze/shared";
import { FileText, Images, LayoutGrid, Mail, Megaphone, type LucideIcon } from "lucide-react";

/** How each section type looks in the editor: icon, short name, one-line help. */
export const SECTION_META: Record<SectionType, { icon: LucideIcon; name: string; help: string; tint: string }> = {
  hero: { icon: Megaphone, name: "Banner", help: "Big headline, short pitch and a button", tint: "bg-brand-100 text-brand-700" },
  services: { icon: LayoutGrid, name: "Cards", help: "Services, classes, products or team", tint: "bg-sky-100 text-sky-700" },
  about: { icon: FileText, name: "About", help: "Your story with key highlights", tint: "bg-emerald-100 text-emerald-700" },
  gallery: { icon: Images, name: "Gallery", help: "A grid of photos with captions", tint: "bg-amber-100 text-amber-700" },
  enquiryForm: { icon: Mail, name: "Enquiry form", help: "Let visitors contact you", tint: "bg-fuchsia-100 text-fuchsia-700" },
};
