import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind utility classes cleanly without conflicting styles. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
