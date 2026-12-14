import { ServiceUnavailableException } from '@nestjs/common';
import type { Connection } from 'mongoose';

export function mongoDatabase(connection: Connection) {
  const { db } = connection;
  if (!db) throw new ServiceUnavailableException('MongoDB connection is not initialized');
  return db;
}

export async function supportsTransactions(connection: Connection) {
  const topology = await mongoDatabase(connection).admin().command({ hello: 1 });
  return Boolean(topology.setName || topology.msg === 'isdbgrid');
}
