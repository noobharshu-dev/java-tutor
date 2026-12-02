import { NextResponse } from "next/server";
import { getStudent } from "@/lib/store";
import { SessionRequestSchema } from "@/lib/validation";

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const parsed = SessionRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const studentId = parsed.data.student_id || "student-1";
    const student = getStudent(studentId);

    return NextResponse.json({
      student_id: student.id,
      name: student.name,
      success: true,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to initialize session", details: String(error) },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const studentId = searchParams.get("student_id") || "student-1";
  const student = getStudent(studentId);

  return NextResponse.json({
    student_id: student.id,
    name: student.name,
    success: true,
  });
}
