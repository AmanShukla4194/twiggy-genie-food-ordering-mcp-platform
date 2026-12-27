import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString("en-IN")}`;
}

export function formatEta(minutes: number): string {
  const m = Math.max(5, Math.round(minutes));
  return `${m} min`;
}

export function spiceLabel(level: number): string {
  if (level <= 0) return "No spice";
  if (level === 1) return "Mild";
  if (level === 2) return "Medium-mild";
  if (level === 3) return "Medium";
  if (level === 4) return "Spicy";
  return "Extra spicy";
}
