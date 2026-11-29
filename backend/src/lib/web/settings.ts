import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface PlatformSettings {
  platformName: string;
  creditPerKg: number;
  minPickupWeight: number;
  allowRegistrations: boolean;
  emailNotifications: boolean;
  autoApproveCenters: boolean;
}

export const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'E-WasteEPR',
  creditPerKg: 1,
  minPickupWeight: 1,
  allowRegistrations: true,
  emailNotifications: true,
  autoApproveCenters: false,
};

const KEY = 'platform';

export async function getSettings(): Promise<PlatformSettings> {
  const row = await prisma.platformSetting.findUnique({ where: { key: KEY } });
  const stored = (row?.value ?? {}) as Partial<PlatformSettings>;
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(next: PlatformSettings): Promise<PlatformSettings> {
  const value = next as unknown as Prisma.InputJsonValue;
  await prisma.platformSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value },
    update: { value },
  });
  return next;
}
