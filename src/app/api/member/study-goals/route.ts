import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { studyGoals } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getCurrentSession, verifyCsrfForSession } from "@/lib/auth";

const createGoalSchema = z.object({
  platformKey: z.enum(["bonjour", "watt_eschool"]),
  courseTitle: z.string().trim().min(2, "Please enter a course or study topic.").max(200),
  notes: z.string().trim().max(500).optional().default(""),
});

const updateGoalSchema = z.object({
  id: z.number().int().positive(),
  progressStatus: z.enum(["planned", "in_progress", "completed"]),
  notes: z.string().trim().max(500).optional(),
});

const deleteGoalSchema = z.object({
  id: z.number().int().positive(),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const parsed = createGoalSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid study goal." },
      { status: 400 }
    );
  }

  const [goal] = await db
    .insert(studyGoals)
    .values({
      userId: session.user.id,
      platformKey: parsed.data.platformKey,
      courseTitle: parsed.data.courseTitle,
      progressStatus: "in_progress",
      notes: parsed.data.notes || null,
      lastStudiedAt: new Date(),
    })
    .returning();

  return NextResponse.json({ ok: true, goal });
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const parsed = updateGoalSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  }

  const [updated] = await db
    .update(studyGoals)
    .set({
      progressStatus: parsed.data.progressStatus,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : undefined,
      lastStudiedAt: new Date(),
    })
    .where(and(eq(studyGoals.id, parsed.data.id), eq(studyGoals.userId, session.user.id)))
    .returning();

  return NextResponse.json({ ok: true, goal: updated });
}

export async function DELETE(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!verifyCsrfForSession(req, session)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }

  const parsed = deleteGoalSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid id." }, { status: 400 });
  }

  await db
    .delete(studyGoals)
    .where(and(eq(studyGoals.id, parsed.data.id), eq(studyGoals.userId, session.user.id)));

  return NextResponse.json({ ok: true });
}
