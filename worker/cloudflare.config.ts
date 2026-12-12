import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// MessageCheck's AI function. The Gemini key is a secret (GEMINI_API_KEY), never in this repo.
export default defineConfig({
  worker: {
    name: "messagecheck-ai",
    entrypoint,
    compatibilityDate: "2026-12-01",
  },
});
