/** Web: a hidden <input type=file> and a Blob download. */
export function pickImportFile(): Promise<{ name: string; text: () => Promise<string>; bytes: () => Promise<Uint8Array> } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.csv,.zip,application/json,text/csv,application/zip';
    input.onchange = () => {
      const f = input.files?.[0];
      resolve(f ? { name: f.name, text: () => f.text(), bytes: async () => new Uint8Array(await f.arrayBuffer()) } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function saveFile(name: string, data: string | Uint8Array<ArrayBuffer>, mimeType: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([data], { type: mimeType }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
