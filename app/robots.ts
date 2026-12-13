import type { MetadataRoute } from 'next'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://lecture-notes-space.vercel.app'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/login', '/privacy'],
      disallow: ['/api/', '/library', '/lectures/'],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
