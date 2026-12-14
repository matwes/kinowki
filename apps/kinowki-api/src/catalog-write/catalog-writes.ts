import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model, Types } from 'mongoose';

import { supportsTransactions } from '../utils/mongo-database';

export type WriteSession = ClientSession | undefined;

@Injectable()
export class CatalogWrites {
  private readonly logger = new Logger(CatalogWrites.name);
  private pending: Promise<void> = Promise.resolve();
  private transactional?: boolean;
  constructor(@InjectConnection() private readonly connection: Connection) {}

  // Concurrent inserts must finish before the referenced account or flyer can be removed.
  private readonly readers = new Set<Promise<void>>();

  withStableReferences<T>(work: () => Promise<T>): Promise<T> {
    const next = this.pending.then(work);
    const finished = next.then(
      () => undefined,
      () => undefined
    );
    this.readers.add(finished);
    void finished.then(() => this.readers.delete(finished));
    return next;
  }

  remove<T>(model: Model<T>, id: string | Types.ObjectId, cleanup: (session: WriteSession) => Promise<unknown>) {
    return this.run(async (session) => {
      // On standalone MongoDB keep the parent until cleanup succeeds, so a failed delete can be retried.
      if (!session && !(await model.exists({ _id: id }))) throw new NotFoundException();
      await cleanup(session);
      const deleted = await model.findByIdAndDelete(id, { session }).exec();
      if (!deleted) throw new NotFoundException();
      return deleted;
    });
  }

  run<T>(work: (session: WriteSession) => Promise<T>): Promise<T> {
    const next = Promise.all([this.pending, ...this.readers]).then(async () => {
      if (this.transactional !== undefined)
        return this.transactional ? this.connection.transaction(work) : work(undefined);
      if (!(await supportsTransactions(this.connection))) {
        this.transactional = false;
        this.logger.warn('Standalone MongoDB cannot roll back multi-document catalogue writes.');
        return work(undefined);
      }
      const result = await this.connection.transaction(work);
      this.transactional = true;
      this.logger.log('MongoDB catalogue transaction committed successfully.');
      return result;
    });
    this.pending = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}
