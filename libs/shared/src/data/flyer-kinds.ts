export const flyerKinds = [
  { value: 1, label: 'powszechny' },
  { value: 5, label: 'sieciowy' },
  { value: 2, label: 'limitowany' },
  { value: 3, label: 'festiwalowy' },
  { value: 6, label: 'promocyjny' },
  { value: 7, label: 'zamknięty' },
  { value: 4, label: 'wideo' },
];

export const flyerKindMap: Record<number, string> = Object.fromEntries(
  flyerKinds.map(({ value, label }) => [value, label])
);
