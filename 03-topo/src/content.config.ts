import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * Every page on this site is an MDX file in src/content/pages/.
 * The filename becomes the URL, and src/pages/[...slug].astro renders it.
 * Adding a page means adding one file — no routing changes.
 */
const pages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    /** Big display headline in the page hero. Falls back to `title`. */
    heading: z.string().optional(),
    /** Short line above the headline. */
    eyebrow: z.string().optional(),
    /** Intro paragraph under the headline. */
    lede: z.string().optional(),
    /** Renders the contour-line hero treatment. Use on the home page. */
    feature: z.boolean().default(false),
    /** Lower = earlier in the nav. Omit to leave the page out of the nav. */
    navOrder: z.number().optional(),
    navLabel: z.string().optional(),
  }),
});

export const collections = { pages };
