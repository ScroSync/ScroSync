'use client';
import { Search } from 'lucide-react';
import { useSearchContext } from 'fumadocs-ui/contexts/search';

/** The large search field on the start page. It opens the same dialog as the one in the menu. */
export function SearchButton() {
  const { setOpenSearch } = useSearchContext();
  return (
    <button
      type="button"
      onClick={() => setOpenSearch(true)}
      className="flex min-h-14 w-full max-w-xl items-center gap-3 rounded-full border border-fd-border bg-fd-card px-5 text-start text-base text-fd-muted-foreground transition-colors hover:border-fd-ring/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fd-ring"
    >
      <Search aria-hidden className="size-5 text-fd-primary" />
      Search the guide
    </button>
  );
}
