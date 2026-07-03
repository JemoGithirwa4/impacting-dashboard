export const API_CONFIG = {
  /** Mock STAC is served from Next.js /api/stac/* routes */
  useMock: true,
  mockBase: "/data",
  apiBase: process.env.NEXT_PUBLIC_API_BASE ?? "/api",
  } as const;