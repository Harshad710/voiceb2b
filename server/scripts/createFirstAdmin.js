/**
 * createFirstAdmin.js — One-time bootstrap script.
 *
 * Creates an ADMIN user directly in MongoDB.
 * This script is NEVER imported by server.js or exposed as an API route.
 * Run it manually from the server/ directory:
 *
 *   node scripts/createFirstAdmin.js <name> <phone> <password> [--yes]
 *
 * Or provide ADMIN_NAME, ADMIN_PHONE, ADMIN_PASSWORD in the environment.
 * The password is hashed automatically by the User model's pre-save hook.
 */

const path     = require('path');
const mongoose = require('mongoose');
const dotenv   = require('dotenv');

// Load .env from the server/ directory (one level up from scripts/)
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Import AFTER dotenv so MONGODB_URI is available
const User = require('../models/User');
const { validatePhone } = require('../utils/validators');

function extractMongoHost(uri) {
  try {
    return new URL(uri).hostname || 'unknown';
  } catch {
    const stripped = String(uri).replace(/^mongodb(\+srv)?:\/\//i, '');
    const afterAuth = stripped.includes('@') ? stripped.split('@').slice(1).join('@') : stripped;
    return afterAuth.split('/')[0].split('?')[0].split(',')[0].split(':')[0] || 'unknown';
  }
}

const positional = process.argv.slice(2).filter((a) => a !== '--yes');
const NAME     = (positional[0] || process.env.ADMIN_NAME || '').trim();
const PHONE    = (positional[1] || process.env.ADMIN_PHONE || '').trim();
const PASSWORD = positional[2] || process.env.ADMIN_PASSWORD || '';

const run = async () => {
  if (!NAME || !PHONE || !PASSWORD) {
    console.error('Usage: node scripts/createFirstAdmin.js <name> <phone> <password> [--yes]');
    console.error('   or set ADMIN_NAME, ADMIN_PHONE, ADMIN_PASSWORD in the environment.');
    process.exit(1);
  }

  const phoneCheck = validatePhone(PHONE);
  if (!phoneCheck.valid) {
    console.error(`Invalid phone: ${phoneCheck.error}`);
    process.exit(1);
  }

  if (!process.env.MONGODB_URI) {
    console.error('❌  MONGODB_URI is not set in .env — cannot connect.');
    process.exit(1);
  }

  const host = extractMongoHost(process.env.MONGODB_URI);
  console.log(`Target database host: ${host}`);
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (!isLocal && !process.argv.includes('--yes')) {
    console.error(`Refusing to run against non-local host "${host}" without --yes.`);
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('📦  MongoDB connected.');

  // Check if an admin with this phone already exists to avoid duplicates
  const existing = await User.findOne({ phone: PHONE });
  if (existing) {
    console.warn(`⚠️  A user with phone ${PHONE} already exists (role: ${existing.role}).`);
    console.warn('    Refusing to create duplicate user.');
    await mongoose.disconnect();
    process.exit(1);
  }

  // role is explicitly set to 'ADMIN' here — this is the ONLY place in the
  // codebase that can legitimately create an ADMIN account outside of MongoDB.
  const admin = await User.create({
    name: NAME,
    phone: PHONE,
    password: PASSWORD, // plaintext — hashed by User pre-save hook before DB write
    role: 'ADMIN',
  });

  console.log('✅  Admin account created successfully!');
  console.log(`    Name  : ${admin.name}`);
  console.log(`    Phone : ${admin.phone}  ← use this to log in`);
  console.log(`    Role  : ${admin.role}`);

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error('❌  Failed to create admin:', err.message);
  process.exit(1);
});
