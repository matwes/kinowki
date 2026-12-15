const firstYear = 1990;
const lastYear = new Date().getFullYear() + 1;
export const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i);
