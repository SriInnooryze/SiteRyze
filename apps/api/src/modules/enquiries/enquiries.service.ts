import { notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

const enquiryView = {
  id: true,
  name: true,
  email: true,
  phone: true,
  company: true,
  message: true,
  answers: true,
  readAt: true,
  createdAt: true,
  site: { select: { id: true, name: true, subdomain: true } },
} as const;

/** The owner's inbox, newest first. Always scoped to the business from the token. */
export async function listEnquiries(businessId: string, opts: { siteId?: string; unread?: boolean }) {
  const where = {
    businessId,
    ...(opts.siteId ? { siteId: opts.siteId } : {}),
    ...(opts.unread ? { readAt: null } : {}),
  };
  const [items, unreadCount] = await Promise.all([
    prisma.enquiry.findMany({ where, select: enquiryView, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.enquiry.count({ where: { businessId, readAt: null } }),
  ]);
  return { items, unreadCount };
}

async function findOwn(businessId: string, id: string) {
  const enquiry = await prisma.enquiry.findFirst({ where: { id, businessId }, select: { id: true } });
  if (!enquiry) throw notFound("Enquiry");
  return enquiry;
}

export async function markRead(businessId: string, id: string, read: boolean) {
  await findOwn(businessId, id);
  return prisma.enquiry.update({ where: { id }, data: { readAt: read ? new Date() : null }, select: enquiryView });
}

export async function remove(businessId: string, id: string) {
  await findOwn(businessId, id);
  await prisma.enquiry.delete({ where: { id } });
}
