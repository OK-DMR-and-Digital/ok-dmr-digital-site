import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const pages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),

    heading: z.string().optional(),

    eyebrow: z.string().optional(),

    lede: z.string().optional(),

    feature: z.boolean().default(false),

    navOrder: z.number().optional(),
    navLabel: z.string().optional(),
  }),
});

export const collections = { pages };
