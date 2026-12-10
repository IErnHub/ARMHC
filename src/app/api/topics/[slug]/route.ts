import { NextResponse } from "next/server";
import { getTopicData, isValidTopicSlug, TOPICS_INDEX } from "@/lib/geo/topics-loader";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  if (slug === "all") {
    return NextResponse.json({ topics: TOPICS_INDEX });
  }

  if (!isValidTopicSlug(slug)) {
    return NextResponse.json(
      { error: "Coğrafya konusu bulunamadı." },
      { status: 404 }
    );
  }

  const topic = getTopicData(slug);
  return NextResponse.json({
    slug: topic.slug,
    title: topic.title,
    subtitle: topic.subtitle,
    itemCount: topic.items.length,
    quizCount: topic.quizzes.length,
    items: topic.items,
  });
}
