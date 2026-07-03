import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Sanitizes a SKU or string to be used as a Firestore document ID.
 * Replaces characters like '/' that are interpretated as path separators.
 */
export function sanitizeMappingId(sku: string | undefined): string {
  if (!sku) return 'N-A';
  // Replace slashes, dots, and other common problematic characters for document IDs
  return sku.replace(/\//g, '_SL_').replace(/\./g, '_DT_').replace(/#/g, '_SH_').replace(/\s/g, '_SP_');
}
