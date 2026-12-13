import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "../contract/openapi.yaml",
  output: "src/api",
  plugins: ["@hey-api/client-fetch"],
});
