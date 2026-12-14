import type { Connection } from 'mongoose';

export interface Migration {
  readonly id: string;
  run(connection: Connection): Promise<void>;
}
