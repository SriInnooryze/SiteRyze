import { PrismaClient } from "@prisma/client";
import { LAYOUTS } from "@siteryze/shared";

const prisma = new PrismaClient();

async function main() {
  for (const layout of LAYOUTS) {
    const data = { name: layout.name, industry: layout.industry, type: layout.type, definition: layout as object };
    await prisma.layout.upsert({ where: { key: layout.key }, update: data, create: { key: layout.key, ...data } });
  }
  console.log(`Seeded ${LAYOUTS.length} layouts`);
}

main().finally(() => prisma.$disconnect());
