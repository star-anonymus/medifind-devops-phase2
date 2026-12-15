import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding admin account...');

  // Never a default: this repository is public, so a password in it is no password
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error('Set ADMIN_PASSWORD (12 characters or more) before seeding');
  }
  const email = process.env.ADMIN_EMAIL || 'admin@medifind.com';
  const adminPasswordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: {}, // runs on every deployment: never undo a password changed in the portal
    create: {
      fullName: 'MediFind Administrator',
      email,
      phoneNumber: '+920000000000',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      isEmailVerified: true,
      isActive: true,
    },
  });

  console.log(`✅ Admin seeded: ${email}`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
