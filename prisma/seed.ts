import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const adminPasswordHash = await bcrypt.hash("Admin123!", 10);
  const playerPasswordHash = await bcrypt.hash("Player123!", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@kpss.app" },
    update: {},
    create: {
      name: "Yönetici Hesabı",
      email: "admin@kpss.app",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      totalXp: 950,
      streakDays: 8,
    },
  });

  const eren = await prisma.user.upsert({
    where: { email: "eren@kpss.app" },
    update: {},
    create: {
      name: "Eren Aydın",
      email: "eren@kpss.app",
      passwordHash: playerPasswordHash,
      role: Role.PLAYER,
      totalXp: 460,
      streakDays: 4,
    },
  });

  const ayse = await prisma.user.upsert({
    where: { email: "ayse@kpss.app" },
    update: {},
    create: {
      name: "Ayşe Kaya",
      email: "ayse@kpss.app",
      passwordHash: playerPasswordHash,
      role: Role.PLAYER,
      totalXp: 840,
      streakDays: 7,
    },
  });

  const badgesData = [
    {
      code: "FIRST_STEP",
      name: "İlk Adım",
      description: "İlk harita etkinliğini tamamla",
      icon: "🧭",
      ruleType: "TOTAL_ACTIONS",
      threshold: 1,
    },
    {
      code: "BLIND_HUNTER",
      name: "Dilsiz Harita Avcısı",
      description: "Dilsiz haritada 5 doğru konum bul",
      icon: "🎯",
      ruleType: "BLIND_CORRECT",
      threshold: 5,
    },
    {
      code: "ECON_MASTER",
      name: "Ekonomi & Tarım Ustası",
      description: "Ekonomi modülünde en az 5 soruyu doğru çöz",
      icon: "🌾",
      ruleType: "ECON_QUIZ_CORRECT",
      threshold: 5,
    },
    {
      code: "SEVEN_REGIONS",
      name: "7 Bölge Fatihi",
      description: "7 farklı coğrafi bölgeden öğe keşfet",
      icon: "🗺️",
      ruleType: "DISCOVERED_REGIONS",
      threshold: 7,
    },
    {
      code: "STREAK_7",
      name: "Seri Çalışkan",
      description: "7 günlük kesintisiz çalışma serisine ulaş",
      icon: "🔥",
      ruleType: "STREAK_DAYS",
      threshold: 7,
    },
  ];

  for (const b of badgesData) {
    await prisma.badge.upsert({
      where: { code: b.code },
      update: {
        name: b.name,
        description: b.description,
        icon: b.icon,
        ruleType: b.ruleType,
        threshold: b.threshold,
      },
      create: b,
    });
  }

  const firstBadge = await prisma.badge.findUnique({
    where: { code: "FIRST_STEP" },
  });
  const streakBadge = await prisma.badge.findUnique({
    where: { code: "STREAK_7" },
  });

  if (firstBadge) {
    await prisma.userBadge.upsert({
      where: {
        userId_badgeId: { userId: eren.id, badgeId: firstBadge.id },
      },
      update: {},
      create: { userId: eren.id, badgeId: firstBadge.id },
    });
    await prisma.userBadge.upsert({
      where: {
        userId_badgeId: { userId: ayse.id, badgeId: firstBadge.id },
      },
      update: {},
      create: { userId: ayse.id, badgeId: firstBadge.id },
    });
  }

  if (streakBadge) {
    await prisma.userBadge.upsert({
      where: {
        userId_badgeId: { userId: ayse.id, badgeId: streakBadge.id },
      },
      update: {},
      create: { userId: ayse.id, badgeId: streakBadge.id },
    });
  }

  const existingChallenges = await prisma.challenge.count();
  if (existingChallenges === 0) {
    const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await prisma.challenge.createMany({
      data: [
        {
          title: "Ekonomi Dilsiz Harita Görevi",
          description: "Ekonomi modülünde dilsiz haritada 5 ürünü doğru bul",
          topicSlug: "ekonomi",
          targetCount: 5,
          xpReward: 50,
          endsAt: nextMonth,
          isActive: true,
        },
        {
          title: "7 Bölge Keşif Turu",
          description: "Haritada toplam 10 farklı coğrafi öğe incele",
          topicSlug: null,
          targetCount: 10,
          xpReward: 50,
          endsAt: nextMonth,
          isActive: true,
        },
      ],
    });
  }

  const existingLogs = await prisma.activityLog.count();
  if (existingLogs === 0) {
    await prisma.activityLog.createMany({
      data: [
        {
          userId: eren.id,
          actionType: "EXPLORE_ITEM",
          topicSlug: "ekonomi",
          itemId: "tutun",
          region: "Ege",
          xpEarned: 5,
        },
        {
          userId: eren.id,
          actionType: "BLIND_MAP_CORRECT",
          topicSlug: "ekonomi",
          itemId: "findik",
          region: "Karadeniz",
          xpEarned: 20,
        },
        {
          userId: ayse.id,
          actionType: "QUIZ_CORRECT",
          topicSlug: "ekonomi",
          itemId: "cay",
          region: "Karadeniz",
          xpEarned: 15,
        },
        {
          userId: admin.id,
          actionType: "EXPLORE_ITEM",
          topicSlug: "daglar",
          itemId: "agri",
          region: "Doğu Anadolu",
          xpEarned: 5,
        },
      ],
    });
  }

  console.log("Seed completed: admin@kpss.app, eren@kpss.app, ayse@kpss.app");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
