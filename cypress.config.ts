import { defineConfig } from "cypress";

export default defineConfig({
  e2e: {
    baseUrl: "http://localhost:3010",
    supportFile: false,
    fixturesFolder: "cypress/fixtures",
    specPattern: "cypress/e2e/**/*.cy.{ts,tsx}",
    video: false,
    defaultCommandTimeout: 30000,
    requestTimeout: 30000,
    responseTimeout: 30000,
    pageLoadTimeout: 60000,
  },
});
