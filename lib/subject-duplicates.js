import { supabaseAdmin } from "@/lib/supabase";

// "Konkani " and "konkani" are the same subject: ignore case and extra spaces.
export const cleanSubjectName = (name) => (typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "");

// SERVER-ONLY. Is there already a subject with this name in the same course and year?
// A duplicate counts as an extra compulsory subject, which blocks the admit cards of the whole course.
export async function findDuplicateSubject({ courseName, yearNumber, subjectName, excludeId = null }) {
  const year = Number(yearNumber) || 1;
  const { data, error } = await supabaseAdmin
    .from("course_subjects")
    .select("id, subject_name, year_number")
    .eq("course_name", courseName);
  if (error) return { duplicate: null, error };
  const wanted = cleanSubjectName(subjectName).toLowerCase();
  const duplicate = (data || []).find(
    (s) => s.id !== excludeId && (Number(s.year_number) || 1) === year && cleanSubjectName(s.subject_name).toLowerCase() === wanted,
  );
  return { duplicate: duplicate || null, error: null };
}
