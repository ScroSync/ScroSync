import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';

/** A short silent film of the steps below it, made with HyperFrames in tutorials/. The step lines are its captions. */
function Tutorial({ slug, title }: { slug: string; title: string }) {
  const base = `/tutorials/${slug}`;
  const missing = !existsSync(join(process.cwd(), 'public', `${base}.mp4`));
  if (missing && process.env.NODE_ENV === 'production') throw new Error(`No tutorial ${slug} in public/tutorials`);
  return (
    <figure className="not-prose tutorial">
      <video controls muted playsInline preload="none" poster={`${base}.jpg`} width={1920} height={1080} aria-label={title}>
        <source src={`${base}.mp4`} type="video/mp4" />
        <track kind="captions" src={`${base}.vtt`} srcLang="en" label="English" />
      </video>
      <figcaption>{title}</figcaption>
    </figure>
  );
}

/** A screen of the app with the sample library. */
function Screen({ name, alt }: { name: 'home' | 'library' | 'show' | 'stats' | 'calendar'; alt: string }) {
  return (
    <figure className="not-prose screen">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/screens/${name}.webp`} alt={alt} width={858} height={1857} loading="lazy" />
    </figure>
  );
}

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Accordion,
    Accordions,
    Step,
    Steps,
    Tab,
    Tabs,
    Tutorial,
    Screen,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
