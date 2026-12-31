/** Set by builds that have a sponsors page; the rows that link to it are hidden otherwise. */
export const SPONSORS_URL = process.env.EXPO_PUBLIC_GITHUB_SPONSORS_URL || null;
/** Store page of the browser extension for this browser, for the web app. */
export const EXTENSION_URL = (/Firefox\//.test(globalThis.navigator?.userAgent ?? '') ? process.env.EXPO_PUBLIC_EXTENSION_URL_FIREFOX : process.env.EXPO_PUBLIC_EXTENSION_URL) || null;
/** Site with the privacy policy and the terms of the hosted service. */
export const LEGAL_URL = process.env.EXPO_PUBLIC_LEGAL_URL || 'https://scrosync.com';
/** Address of ScroSync Hosted: the server of a phone app from the stores. Its terms, trial and prices apply to no other server. */
export const HOSTED_SERVER = 'https://api.scrosync.com';
/** Origin of its web app. The browser extension trusts this one; every other server is added by its user. */
export const HOSTED_APP = 'https://scrosync.com';
/** Source of the code this build runs (GNU AGPL section 13). A server running changed code must point this at its own source. */
export const SOURCE_URL = process.env.EXPO_PUBLIC_SOURCE_URL || 'https://github.com/scrosync/scrosync';
