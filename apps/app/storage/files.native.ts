import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function pickImportFile(): Promise<{ name: string; text: () => Promise<string>; bytes: () => Promise<Uint8Array> } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/csv', 'text/comma-separated-values', 'text/plain', 'application/zip', 'application/x-zip-compressed'], copyToCacheDirectory: true });
  const asset = r.canceled ? null : r.assets[0];
  if (!asset) return null;
  const f = new File(asset.uri);
  return { name: asset.name, text: () => f.text(), bytes: () => f.bytes() };
}

export async function saveFile(name: string, data: string | Uint8Array<ArrayBuffer>, mimeType: string): Promise<void> {
  const f = new File(Paths.cache, name);
  f.create({ overwrite: true });
  await f.write(data);
  await Sharing.shareAsync(f.uri, { mimeType, dialogTitle: name });
}
