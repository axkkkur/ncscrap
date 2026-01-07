// jest.config.cjs
module.exports = {
  projects: [
    {
      displayName: "unit",
      preset: "ts-jest",
      testEnvironment: "node",
      rootDir: ".",
      testMatch: ["<rootDir>/src/**/*.test.ts"],
      testPathIgnorePatterns: ["/node_modules/", "/dist/"],
    },
    {
      displayName: "e2e", // <-- used by --selectProjects e2e
      preset: "ts-jest",
      testEnvironment: "node",
      rootDir: ".",
      testMatch: ["<rootDir>/src/**/__e2e__/**/*.e2e.test.ts"], // <-- matches your file
      testPathIgnorePatterns: ["/node_modules/", "/dist/"],
      setupFiles: ["dotenv/config"], // load .env for live scrapes
      maxWorkers: 1,                 // serialize to avoid rate limits
    },
  ],
};
