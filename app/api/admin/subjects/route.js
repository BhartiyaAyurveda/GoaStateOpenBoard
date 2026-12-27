import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { cleanSubjectName, findDuplicateSubject } from "@/lib/subject-duplicates";

export async function GET(request) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const course_name = searchParams.get("course_name");
  const year_number = searchParams.get("year_number");

  let query = supabaseAdmin.from("course_subjects").select("*").order("created_at", { ascending: true });
  if (course_name) query = query.eq("course_name", course_name);
  if (year_number) query = query.eq("year_number", Number(year_number));

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, data: data || [] });
}

export async function POST(request) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { course_name, subject_code, theory_max, practical_max, ca_max, year_number } = body;
  const subject_name = cleanSubjectName(body.subject_name);

  if (!course_name || !subject_name) return NextResponse.json({ error: "course_name and subject_name are required" }, { status: 400 });

  const { duplicate, error: dupError } = await findDuplicateSubject({ courseName: course_name, yearNumber: year_number, subjectName: subject_name });
  if (dupError) return NextResponse.json({ error: "Could not check the existing subjects. Please try again." }, { status: 500 });
  if (duplicate) return NextResponse.json({ error: `"${subject_name}" is already added to this course.` }, { status: 409 });

  const { data, error } = await supabaseAdmin
    .from("course_subjects")
    .insert({ course_name, subject_name, subject_code: subject_code || null, theory_max: theory_max ?? 100, practical_max: practical_max ?? 0, ca_max: ca_max ?? 0, year_number: year_number ?? 1, is_language_option: body.is_language_option === true })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, data }, { status: 201 });
}
