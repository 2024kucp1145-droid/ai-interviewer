/** A file in public/, with the site's base path in front (NEXT_PUBLIC_BASE_PATH, empty by default). */
export const BASE = "https://smartduke.studio/demo/pendulum";
export const asset = (path: string) => (BASE && path.startsWith(`${BASE}/`) ? path : `${BASE}${path}`);
