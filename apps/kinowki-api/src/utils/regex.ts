export function getRegex(text: string) {
  return new RegExp(escapeRegExp(text), 'i');
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
