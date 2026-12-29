'use client';

import { useState } from 'react';

export function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState('Copy');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setLabel('Copied');
    } catch {
      setLabel('Select and copy'); // no clipboard access, for example on plain http
    }
    setTimeout(() => setLabel('Copy'), 2000);
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      className="min-h-11 rounded-full px-4 text-sm font-bold text-text transition-colors hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-accent"
    >
      {label}
    </button>
  );
}
