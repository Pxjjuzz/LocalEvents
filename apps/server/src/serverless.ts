import type { IncomingMessage, ServerResponse } from "node:http";

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => unknown;

let appPromise: Promise<RequestHandler> | null = null;

async function getApp(): Promise<RequestHandler> {
  if (!appPromise) {
    appPromise = (async () => {
      const [{ sqlite }, { migrate }, { seedDatabase }, { createApp }] = await Promise.all([
        import("./db/client.js"),
        import("./db/migrate.js"),
        import("./db/seed.js"),
        import("./app.js"),
      ]);
      migrate(sqlite);
      if (process.env.SKIP_SEED !== "true") {
        seedDatabase(sqlite);
      }
      return createApp() as unknown as RequestHandler;
    })();
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = await getApp();
    return app(req, res);
  } catch (error) {
    appPromise = null;
    const message = error instanceof Error ? error.message : String(error);
    console.error("[serverless] initialization failed:", error);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: {
          code: "serverless_init_failed",
          message,
        },
      }),
    );
  }
}
