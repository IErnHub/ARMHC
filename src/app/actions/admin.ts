"use server";

import { isValidTopicSlug } from "@/lib/geo/topics-loader";


import { revalidatePath } from "next/cache";
import { badgeMetrics } from "@/lib/gamification";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session?.user?.id || role !== "ADMIN") {
    throw new Error("Bu işlem için Yönetici (ADMIN) yetkisi gereklidir.");
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("Veritabanı bağlantısı (.env DATABASE_URL) ayarlanmamış.");
  }
}

const badgeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9_]+$/, "Kod yalnızca BÜYÜK HARF, rakam ve _ içerebilir."),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(4).max(200),
  icon: z.string().trim().min(1).max(8),
  ruleType: z
    .string()
    .refine((value) =>
      Object.prototype.hasOwnProperty.call(badgeMetrics, value),
    ),
  threshold: z.coerce.number().int().min(1).max(10000),
});

export async function createBadgeAction(formData: FormData) {
  await requireAdmin();
  const parsed = badgeSchema.parse({
    code: formData.get("code"),
    name: formData.get("name"),
    description: formData.get("description"),
    icon: formData.get("icon") || "🏅",
    ruleType: formData.get("ruleType"),
    threshold: formData.get("threshold"),
  });

  await prisma.badge.create({ data: parsed });
  revalidatePath("/yonetici");
  revalidatePath("/profil");
}

export async function deleteBadgeAction(formData: FormData) {
  await requireAdmin();
  const id = z.string().min(1).parse(formData.get("id"));
  await prisma.badge.delete({ where: { id } });
  revalidatePath("/yonetici");
  revalidatePath("/profil");
}

const updateBadgeSchema = z.object({
  ruleType: badgeSchema.shape.ruleType,
  threshold: badgeSchema.shape.threshold,
  id: z.string().min(1),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(4).max(200),
  icon: z.string().trim().min(1).max(8),
});

export async function updateBadgeAction(formData: FormData) {
  await requireAdmin();
  const parsed = updateBadgeSchema.parse({
    ruleType: formData.get("ruleType"),
    threshold: formData.get("threshold"),
    id: formData.get("id"),
    name: formData.get("name"),
    description: formData.get("description"),
    icon: formData.get("icon") || "🏅",
  });

  await prisma.badge.update({
    where: { id: parsed.id },
    data: {
      ruleType: parsed.ruleType,
      threshold: parsed.threshold,
      name: parsed.name,
      description: parsed.description,
      icon: parsed.icon,
    },
  });
  revalidatePath("/yonetici");
  revalidatePath("/profil");
}

const challengeSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(5).max(250),
  topicSlug: z.string().trim().refine(isValidTopicSlug).optional(),
  targetCount: z.coerce.number().int().min(1).max(500),
  xpReward: z.coerce.number().int().min(5).max(1000),
  daysValid: z.coerce.number().int().min(1).max(365).default(14),
});

export async function createChallengeAction(formData: FormData) {
  await requireAdmin();
  const parsed = challengeSchema.parse({
    title: formData.get("title"),
    description: formData.get("description"),
    topicSlug: formData.get("topicSlug") || undefined,
    targetCount: formData.get("targetCount"),
    xpReward: formData.get("xpReward"),
    daysValid: formData.get("daysValid") || 14,
  });

  const endsAt = new Date(Date.now() + parsed.daysValid * 24 * 60 * 60 * 1000);

  await prisma.challenge.create({
    data: {
      title: parsed.title,
      description: parsed.description,
      topicSlug: parsed.topicSlug || null,
      targetCount: parsed.targetCount,
      xpReward: parsed.xpReward,
      endsAt,
      isActive: true,
    },
  });
  revalidatePath("/yonetici");
  revalidatePath("/profil");
}

export async function toggleChallengeAction(formData: FormData) {
  await requireAdmin();
  const id = z.string().min(1).parse(formData.get("id"));
  const current = await prisma.challenge.findUnique({ where: { id } });
  if (!current) return;
  await prisma.challenge.update({
    where: { id },
    data: { isActive: !current.isActive },
  });
  revalidatePath("/yonetici");
  revalidatePath("/profil");
}

export async function deleteChallengeAction(formData: FormData) {
  await requireAdmin();
  const id = z.string().min(1).parse(formData.get("id"));
  await prisma.challenge.delete({ where: { id } });
  revalidatePath("/yonetici");
  revalidatePath("/profil");
}

const updateChallengeSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(5).max(250),
  targetCount: z.coerce.number().int().min(1).max(500),
  xpReward: z.coerce.number().int().min(5).max(1000),
});

export async function updateChallengeAction(formData: FormData) {
  await requireAdmin();
  const parsed = updateChallengeSchema.parse({
    id: formData.get("id"),
    title: formData.get("title"),
    description: formData.get("description"),
    targetCount: formData.get("targetCount"),
    xpReward: formData.get("xpReward"),
  });

  await prisma.challenge.update({
    where: { id: parsed.id },
    data: {
      title: parsed.title,
      description: parsed.description,
      targetCount: parsed.targetCount,
      xpReward: parsed.xpReward,
    },
  });
  revalidatePath("/yonetici");
  revalidatePath("/profil");
}
