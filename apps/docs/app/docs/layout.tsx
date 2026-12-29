import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/notebook';
import { baseOptions } from '@/lib/layout.shared';

/** Each folder of content/docs marked as a root is a tab with its own sidebar. */
export default function Layout({ children }: LayoutProps<'/docs'>) {
  return (
    <DocsLayout tree={source.getPageTree()} {...baseOptions()} nav={{ ...baseOptions().nav, mode: 'top' }} tabMode="navbar">
      {children}
    </DocsLayout>
  );
}
