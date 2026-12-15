import { listResult } from './list-results';

describe('List results', () => {
  const page = { data: ['current'], totalRecords: 31 };

  it('keeps rows during a refresh and clears them for a new query', () => {
    expect(listResult({ status: 'reloading', value: page })).toEqual({ ...page, loading: true, error: null });
    expect(listResult({ status: 'loading', value: undefined })).toEqual({
      data: [],
      totalRecords: 0,
      loading: true,
      error: null,
    });
  });

  it('shows the API error safely and clears it after a successful retry', () => {
    const error = Object.assign(new Error('internal'), { status: 503 });
    expect(listResult({ status: 'error', error })).toEqual({
      loading: false,
      data: [],
      totalRecords: 0,
      error: 'Usługa jest chwilowo niedostępna. Spróbuj ponownie później.',
    });
    expect(listResult({ status: 'resolved', value: page })).toEqual({ ...page, loading: false, error: null });
    expect(listResult({ status: 'local', value: page }).data).toBe(page.data);
  });
});
