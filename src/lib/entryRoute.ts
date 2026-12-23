// Where a signed-in person lands, and which return paths are safe to follow after sign-in.

export const ONBOARDING_PATH = "/primeiros-passos";
export const SELECT_ORG_PATH = "/select-org";
const POST_AUTH_KEY = "ghg.postAuthPath";

/** Only in-app paths are accepted, so a crafted link cannot send someone to another site. */
export function safeRedirectPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  return value;
}

/** Path a signed-in person must visit before opening an inventory, or null when they may proceed. */
export function requiredEntryPath(state: { organizationCount: number; isSuperAdmin: boolean; hasCurrentOrg: boolean }): string | null {
  if (state.organizationCount === 0 && !state.isSuperAdmin) return ONBOARDING_PATH;
  if (!state.hasCurrentOrg) return SELECT_ORG_PATH;
  return null;
}

export function rememberPostAuthPath(path: string) {
  sessionStorage.setItem(POST_AUTH_KEY, path);
}

export function takePostAuthPath(): string | null {
  const path = safeRedirectPath(sessionStorage.getItem(POST_AUTH_KEY));
  sessionStorage.removeItem(POST_AUTH_KEY);
  return path;
}
