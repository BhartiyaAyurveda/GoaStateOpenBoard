import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { cleanSubjectName, findDuplicateSubject } from "@/lib/subject-duplicates";

export async function PATCH(request, { params }) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = (await params).id;
  const body = await request.json();
  const { subject_code, theory_max, practical_max, ca_max } = body;

  // the name is only checked when it is being sent
  let subject_name;
  if (body.subject_name !== undefined) {
    subject_name = cleanSubjectName(body.subject_name);
    if (!subject_name) return NextResponse.json({ error: "Subject name is required" }, { status: 400 });

    const { data: current, error: currentError } = await supabaseAdmin
      .from("course_subjects")
      .select("course_name, year_number")
      .eq("id", id)
      .maybeSingle();
    if (currentError) return NextResponse.json({ error: "Could not load the subject. Please try again." }, { status: 500 });
    if (!current) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

    const { duplicate, error: dupError } = await findDuplicateSubject({ courseName: current.course_name, yearNumber: current.year_number, subjectName: subject_name, excludeId: id });
    if (dupError) return NextResponse.json({ error: "Could not check the existing subjects. Please try again." }, { status: 500 });
    if (duplicate) return NextResponse.json({ error: `"${subject_name}" is already added to this course.` }, { status: 409 });
  }

  const updates = { subject_name, subject_code, theory_max, practical_max, ca_max };
  if (typeof body.is_language_option === "boolean") updates.is_language_option = body.is_language_option;

  const { data, error } = await supabaseAdmin
    .from("course_subjects")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, data });
}

export async function DELETE(request, { params }) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Block delete if marks exist
  const { data: marks } = await supabaseAdmin
    .from("student_subject_marks")
    .select("id")
    .eq("subject_id", (await params).id)
    .limit(1);

  if (marks && marks.length > 0) return NextResponse.json({ error: "Cannot delete subject with existing student marks" }, { status: 400 });

  const { error } = await supabaseAdmin.from("course_subjects").delete().eq("id", (await params).id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
