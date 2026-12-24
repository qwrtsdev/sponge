/** The address of the folder with the landing page. The editor is one folder below it, and either may be served from any place. */
const here = import.meta.url
export const SITE = import.meta.env?.DEV ? '/' : new URL('../', here).href
