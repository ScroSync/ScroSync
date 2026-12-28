import { source } from '@/lib/source';
import { createFromSource } from 'fumadocs-core/search/server';

// The whole index, built once: the browser downloads it and searches it itself.
export const { staticGET: GET } = createFromSource(source);
export const revalidate = false;
