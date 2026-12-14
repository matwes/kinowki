import { ServiceUnavailableException } from '@nestjs/common';
import { createConnection } from 'mongoose';

import { CatalogWrites } from './catalog-writes';

it('rejects writes before MongoDB initialization without falling back to standalone mode', async () => {
  const connection = createConnection();
  const work = jest.fn();
  try {
    await expect(new CatalogWrites(connection).run(work)).rejects.toThrow(ServiceUnavailableException);
    expect(work).not.toHaveBeenCalled();
  } finally {
    await connection.destroy();
  }
});
