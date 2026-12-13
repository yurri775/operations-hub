export const REPORT_SCOPE_KEYS = ["date_from", "date_to", "team_id", "category_id"] as const;

export function reportScope(params: Pick<URLSearchParams, "get">): URLSearchParams {
  const scope = new URLSearchParams();
  for (const key of REPORT_SCOPE_KEYS) {
    const value = params.get(key);
    if (value) scope.set(key, value);
  }
  return scope;
}

export function reportHref(path: string, scope: URLSearchParams, extra?: Record<string, string>): string {
  const query = new URLSearchParams(scope);
  for (const [key, value] of Object.entries(extra ?? {})) query.set(key, value);
  return query.size ? `${path}?${query}` : path;
}
