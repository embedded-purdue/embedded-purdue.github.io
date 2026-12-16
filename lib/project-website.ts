export function isProjectWebsite(value: string): boolean {
  return /^https?:\/\//i.test(value) && URL.canParse(value);
}
