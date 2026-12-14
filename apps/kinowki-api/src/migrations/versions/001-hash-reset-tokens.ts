import { hashResetToken } from '../../user/reset-token';
import { mongoDatabase } from '../../utils/mongo-database';
import type { Migration } from '../migration';

export const hashResetTokens: Migration = {
  id: '001-hash-reset-tokens',
  async run(connection) {
    const users = mongoDatabase(connection).collection<{ resetPasswordToken: string }>('users');
    const legacy = users.find({ resetPasswordToken: /^[a-f0-9]{64}$/ }, { projection: { resetPasswordToken: 1 } });
    for await (const { _id, resetPasswordToken } of legacy) {
      // If the user reset or replaced this link concurrently, leave the newer value alone.
      const result = await users.updateOne(
        { _id, resetPasswordToken },
        { $set: { resetPasswordToken: hashResetToken(resetPasswordToken) } }
      );
      if (!result.acknowledged) throw new Error('Unconfirmed reset token migration');
    }
  },
};
