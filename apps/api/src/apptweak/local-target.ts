import type { Prisma } from '@prisma/client';
import { AppTweakError } from './errors';

export async function appTarget(tx: Prisma.TransactionClient, id: string) {
  const app = await tx.app.findFirst({
    where: { id },
    select: {
      id: true,
      store: true,
      storeAppId: true,
      country: true,
      primaryAppId: true,
    },
  });
  if (!app) throw new AppTweakError('TARGET_NOT_FOUND');
  return app;
}
