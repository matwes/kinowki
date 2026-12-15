// Omit an empty field on creation. Send null only when clearing a stored value.
export function optionalValue<T extends string | number>(value: T | null | undefined, previous?: T | null) {
  if (value != null && value !== '') return value;
  return previous == null || previous === '' ? undefined : null;
}
