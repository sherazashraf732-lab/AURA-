import { onRequest as __api___path___ts_onRequest } from "C:\\Users\\Hp\\Downloads\\AURA_CLAUDE_MASTER_BUILD_PACKAGE\\AURA_CLAUDE_MASTER_BUILD_PACKAGE\\apps\\web\\functions\\api\\[[path]].ts"

export const routes = [
    {
      routePath: "/api/:path*",
      mountPath: "/api",
      method: "",
      middlewares: [],
      modules: [__api___path___ts_onRequest],
    },
  ]