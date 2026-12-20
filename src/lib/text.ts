export function getInitials(value: string): string {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return words
    .slice(0, 2)
    .map((word) => word.slice(0, 1).toLocaleUpperCase())
    .join("");
}

export function titleCase(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/(^|[\s-])\S/g, (letter) => letter.toLocaleUpperCase());
}
