/** URL of an uploaded image. Kept free of axios/zustand so server components can use it. */
export const mediaUrl = (id: string) => `/api/media/${id}/file`;

/**
 * Public address of a site. Locally, browsers resolve *.localhost to this machine,
 * so http://name.localhost:3000 works with no setup. Set NEXT_PUBLIC_SITE_URL_TEMPLATE
 * to "https://{subdomain}.siteryze.com" in production.
 */
export const siteUrl = (subdomain: string) =>
  (process.env.NEXT_PUBLIC_SITE_URL_TEMPLATE ?? "http://{subdomain}.localhost:3000").replace("{subdomain}", subdomain);
