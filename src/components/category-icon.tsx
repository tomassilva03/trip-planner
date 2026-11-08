import { categoryOf } from "@/lib/categories";

export function CategoryIcon({ category, size = 24 }: { category: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={categoryOf(category).icon} />
    </svg>
  );
}
