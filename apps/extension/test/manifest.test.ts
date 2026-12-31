import { expect, it } from 'vitest';
// @ts-expect-error plain build script without types
import { manifest } from '../build.mjs';

it('store builds trust only the real app and ask for no host at install', () => {
  const chrome = manifest('chrome', { store: true });
  expect(chrome).not.toHaveProperty('host_permissions');
  expect(chrome.permissions).toEqual(['scripting', 'storage']);
  expect(chrome.description.length).toBeLessThanOrEqual(132);
  for (const browser of ['chrome', 'firefox', 'safari']) expect(manifest(browser, { store: true }).content_scripts[0].matches).toEqual(['https://scrosync.com/*']);
  expect(manifest('chrome').content_scripts[0].matches).toContain('http://localhost/*');
});

it('has a toolbar button and tells Firefox users what it collects', () => {
  expect(manifest('chrome')).toHaveProperty('action');
  expect(manifest('firefox').browser_specific_settings.gecko.data_collection_permissions.required).toEqual(['browsingActivity', 'websiteContent']);
});

it('asks only for services that were checked against the real site', () => {
  const hosts = manifest().optional_host_permissions.join(' ');
  expect(hosts).toContain('netflix.com');
  expect(hosts).not.toMatch(/sonyliv|zee5|disneyplus|hbomax|max\.com/);
});
