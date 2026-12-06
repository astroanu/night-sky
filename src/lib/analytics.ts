/** Web Analytics runs on Vercel production deployments only, never on previews or local builds. */
export function analyticsEnabled(vercelEnv: string | undefined): boolean {
  return vercelEnv === "production";
}
