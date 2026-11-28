import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.warn('Skipping prisma seed in production');
    return;
  }
  const passwordHash = await bcrypt.hash('demo-password-123', 12);

  await prisma.user.upsert({
    where: { email: 'alice@demo.local' },
    update: {},
    create: {
      email: 'alice@demo.local',
      passwordHash,
      name: 'Alice Demo',
    },
  });

  await prisma.user.upsert({
    where: { email: 'bob@demo.local' },
    update: {},
    create: {
      email: 'bob@demo.local',
      passwordHash,
      name: 'Bob Demo',
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });