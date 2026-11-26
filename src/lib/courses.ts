export type CourseCategory = "programming" | "robotics" | "artificial_intelligence";

export function normalizeCourseCategory(category: string | null | undefined): CourseCategory {
  if (category === "robotics" || category === "artificial_intelligence") {
    return category;
  }
  return "programming";
}
