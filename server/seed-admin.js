import mongoose from 'mongoose';
import User from './models/User.js';
import { passwordProblem, hashPassword } from './passwords.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_EMAIL) {
  console.error('ADMIN_EMAIL is missing. Set it in server/.env.');
  process.exit(1);
}

const problem = ADMIN_PASSWORD ? passwordProblem(ADMIN_PASSWORD) : 'it is missing';
if (problem) {
  console.error(`ADMIN_PASSWORD is not usable: ${problem}. Set it in server/.env.`);
  process.exit(1);
}

async function seedAdmin() {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  await User.init();

  const email = ADMIN_EMAIL.trim().toLowerCase();
  let admin = await User.findOne({ email });
  const existed = admin !== null;

  if (!existed) {
    admin = new User({ email });
  }
  admin.passwordHash = await hashPassword(ADMIN_PASSWORD);
  admin.role = 'admin';
  await admin.save();

  console.log(`Administrator ${admin.email} ${existed ? 'replaced' : 'created'}.`);
}

try {
  await seedAdmin();
} catch (err) {
  console.error('Creating the administrator failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}