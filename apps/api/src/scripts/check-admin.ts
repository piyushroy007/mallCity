import mongoose from 'mongoose';
import { USER_ROLES } from '@mallcity/shared';
import { config } from '../configs/env.config';
import { UserModel } from '../models/user.model';

// Diagnose the configured seed identity without reading passwords or changing users or indexes.
async function checkAdmin(): Promise<void> {
  try {
    await mongoose.connect(config.mongoUri, { autoIndex: false, autoCreate: false });
    console.log('Database:', mongoose.connection.name);
    const { email, username } = config.adminSeed;
    const user = await UserModel.findOne({ email }).select('_id role').lean();
    const byName = await UserModel.findOne({ username }).select('_id').lean();
    if (byName && String(byName._id) !== String(user?._id)) {
      console.warn('ADMIN_USERNAME belongs to another email. Resolve this before running seed:admin.');
    }
    if (!user) {
      console.error('ADMIN_EMAIL was not found. Check the database name and email in apps/api/.env.');
      process.exitCode = 1;
    } else if (user.role !== USER_ROLES.ADMIN) {
      console.error('ADMIN_EMAIL exists without the admin role. Verify ownership before changing roles.');
      process.exitCode = 1;
    } else {
      console.log('Admin account found. Sign in with its email and stored password. Password not tested.');
    }
  } finally {
    await mongoose.disconnect();
  }
}

checkAdmin().catch(() => {
  console.error('Could not check the account. Verify MongoDB connectivity and read permissions.');
  process.exitCode = 2;
});
