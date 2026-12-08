import type { LayoutDefinition } from "@siteryze/shared";
import { prisma } from "../../lib/prisma";

export async function listLayouts(type?: "B2B" | "B2C") {
  const rows = await prisma.layout.findMany({ where: type ? { type } : {}, orderBy: { name: "asc" } });
  return rows.map((r) => {
    const def = r.definition as unknown as LayoutDefinition;
    return {
      key: r.key,
      name: r.name,
      industry: r.industry,
      type: r.type,
      description: def.description,
      styleTags: def.styleTags,
      theme: def.theme,
      directions: def.directions ?? [],
      pages: def.pages.map((p) => p.title),
    };
  });
}
