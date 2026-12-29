// Static files only. `bunx cf deploy out` in this folder uploads what build.sh made; see build.sh.
export default {
  worker: {
    name: 'scrosync-site',
    compatibilityDate: '2026-12-01',
    domains: ['scrosync.com'],
    assets: { notFoundHandling: '404-page' },
  },
};
