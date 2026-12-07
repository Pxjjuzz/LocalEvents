import express from "express";
import handler from "./dist/serverless.js";

// Vercel validates this source entrypoint before running the service build.
const app = express();
app.use(handler);

export default app;
