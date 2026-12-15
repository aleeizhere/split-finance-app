import { ApiError } from "@/lib/api";

/** Human message for a failed request, for the form-level alert. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.messages[0];
  return "Something went wrong. Please try again.";
}
