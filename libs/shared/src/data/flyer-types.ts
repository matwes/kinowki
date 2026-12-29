export const tattooType = 9;
export const stickerType = 10;

// A second scan is optional for these types, even when the reverse is not marked blank.
export const optionalReverseTypes = [stickerType, tattooType];

export const flyerTypes = [
  { value: 1, label: 'miękka' },
  { value: 2, label: 'sztywna' },
  { value: 3, label: 'pocztówka' },
  { value: 4, label: 'zakładka' },
  { value: 5, label: 'profilowana' },
  { value: 6, label: 'rozkładana' },
  { value: 7, label: 'zszywana' },
  { value: 8, label: 'plan lekcji' },
  { value: tattooType, label: 'tatuaż' },
  { value: stickerType, label: 'naklejka' },
  { value: 11, label: 'wizytówka' },
  { value: 12, label: 'zawieszka' },
  { value: 13, label: 'kalendarzyk' },
  { value: 15, label: 'kolorowanka' },
  { value: 16, label: 'karta' },
  { value: 14, label: 'inna' },
];

export const flyerTypeMap: Record<number, string> = Object.fromEntries(
  flyerTypes.map(({ value, label }) => [value, label])
);
