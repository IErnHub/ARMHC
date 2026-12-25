"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { signOut } from "@/auth";
import { prisma } from "@/lib/prisma";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Ad en az 2 karakter olmalıdır.").max(60),
  email: z.string().trim().email("Geçerli bir e-posta adresi girin."),
  password: z
    .string()
    .min(6, "Parola en az 6 karakter olmalıdır.")
    .max(100),
});

export interface RegisterResult {
  ok: boolean;
  error?: string;
}

export async function registerUserAction(input: {
  name: string;
  email: string;
  password: string;
}): Promise<RegisterResult> {
  if (!process.env.DATABASE_URL) {
    return {
      ok: false,
      error: "Veritabanı bağlantısı (.env DATABASE_URL) henüz ayarlanmamış.",
    };
  }

  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Geçersiz form verisi.",
    };
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return {
      ok: false,
      error: "Bu e-posta adresiyle kayıtlı bir hesap zaten var.",
    };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  await prisma.user.create({
    data: {
      name: parsed.data.name,
      email,
      passwordHash,
      role: "PLAYER",
      totalXp: 0,
      streakDays: 1,
    },
  });

  return { ok: true };
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
