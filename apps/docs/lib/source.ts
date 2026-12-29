import { llms, loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { docsRoute } from './shared';
import { defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    // `nav` is the short name for the menu. `title` is the full one, for the page and for search engines.
    schema: pageSchema.extend({ nav: pageSchema.shape.icon }),
  },
  meta: {
    schema: metaSchema,
  },
});

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader(docs.toFumadocsSource(), {
  baseUrl: docsRoute,
  plugins: [lucideIconsPlugin()],
  pageTree: {
    transformers: [
      {
        file(node, path) {
          const file = path ? this.storage.read(path) : undefined;
          if (file?.format === 'page') node.name = file.data.nav ?? node.name;
          return node;
        },
      },
    ],
  },
});

export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`,
});
