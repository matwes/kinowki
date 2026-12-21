export const contactTopics = ['Pytanie', 'Błąd w katalogu', 'Pomysł', 'Inna sprawa'] as const;
export const contactMessageLimit = 2000;
export const contactImageLimit = 5 * 1024 * 1024;

export interface ContactDto {
  topic: (typeof contactTopics)[number];
  email: string;
  message: string;
  url?: string;
  website?: string;
}
