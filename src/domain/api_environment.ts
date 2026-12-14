// Which of the backend's two environments the page calls: production, or the
// `staging-<name>` functions that sit beside production's in the same project.
// It is decided once at build time from the Vercel environment (next.config.ts,
// account_deletion_config.ts), never from a remote value, so a production build
// can't be switched to staging.

export enum ApiEnvironment {
  Production = "production",
  Staging = "staging",
}
