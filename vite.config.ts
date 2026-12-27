import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command, mode }) => {
  // Server code reads process.env. Vite only exposes VITE_* to the browser, so
  // loading the rest here keeps private keys on the server.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ""))) {
    process.env[key] ??= value;
  }

  return {
    server: { port: 8080 },
    resolve: { dedupe: ["react", "react-dom", "@tanstack/react-query"] },
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        // src/server.ts wraps the default entry with a readable error page.
        server: { entry: "server" },
        importProtection: { behavior: "error" },
      }),
      // Builds a plain Node server. Set NITRO_PRESET to target another host.
      ...(command === "build"
        ? [
            nitro({
              defaultPreset: "node-server",
              output: { dir: process.env["BUILD_DIR"] || ".output" },
            }),
          ]
        : []),
      react(),
    ],
  };
});
