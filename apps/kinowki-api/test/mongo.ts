const url = process.env.KINOWKI_TEST_MONGO_URL;

export const integration = url ? describe : describe.skip;

export function testMongoUrl() {
  if (!url) throw new Error('KINOWKI_TEST_MONGO_URL is required for MongoDB integration tests');
  return url;
}
