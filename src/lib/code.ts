
export function codeFromUrl(search: string) {
  const raw = new URLSearchParams(search).get("room") ?? "";
  return raw.toUpperCase().match(/[A-Z0-9]+/)?.[0].slice(0, 4) ?? "";
}
