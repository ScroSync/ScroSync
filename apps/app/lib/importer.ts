import { applyImport, importScroSync, parseImportFile, parseTraktZip } from '@scrosync/resolver';
import { pickImportFile } from '@/storage/files';
import { timeZone, type useServices } from '@/storage/ServicesProvider';
import { makeFindImdb, makeResolver } from '@/svod/sources';

type S = ReturnType<typeof useServices>;

/** Imports run on this device and sync like any other change, so they work offline and in Strict E2EE. Returns null when no file was chosen. */
export async function importFromFile(s: S): Promise<string | null> {
  const file = await pickImportFile();
  if (!file) return null;
  const parsed = /\.zip$/i.test(file.name) ? { source: 'trakt' as const, rows: parseTraktZip(await file.bytes()) } : parseImportFile(file.name, await file.text());
  if (parsed.source === 'scrosync') {
    const restored = await importScroSync(s.store, parsed.backup);
    return `Restored ${restored} rows from the backup.${parsed.skipped ? ` Damaged rows left out: ${parsed.skipped}.` : ''}`;
  }
  const r = await applyImport(s.library, s.store, parsed.source, parsed.rows, { resolver: await makeResolver(s), findImdb: await makeFindImdb(s), timeZone });
  return `${file.name}: ${r.plays} plays, ${r.ratings} ratings, ${r.watchlist} watchlist${r.review ? `, ${r.review} to review` : ''}${r.unmatched ? `, ${r.unmatched} unmatched` : ''}.`;
}
