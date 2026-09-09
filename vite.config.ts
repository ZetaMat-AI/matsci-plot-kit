import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  if (mode === "library") {
    return {
      plugins: [react()],
      build: {
        emptyOutDir: false,
        lib: {
          entry: "src/index.ts",
          formats: ["es", "cjs"],
          fileName: (format) => (format === "es" ? "index.js" : "index.cjs"),
        },
        rollupOptions: {
          external: [
            "react",
            "react-dom",
            "react/jsx-runtime",
            "recharts",
            "plotly.js",
            "plotly.js/lib/core",
            "plotly.js/lib/scatter",
            "react-plotly.js",
          ],
          output: {
            assetFileNames: "styles.css",
          },
        },
      },
    };
  }

  return { plugins: [react()] };
});
