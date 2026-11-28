const clean = (v: string | undefined) => v?.trim().replace(/^["']|["']$/g, '').trim() || undefined;

/** The site's public address: SITE_URL if set, else the Vercel production domain, else the live address. */
export function publicSiteUrl() {
  const explicit = clean(process.env.SITE_URL);
  if (explicit) return explicit.replace(/\/+$/, '');
  const production = clean(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (production) return `https://${production}`;
  return 'https://upd-tmc-fellowship.vercel.app';
}
