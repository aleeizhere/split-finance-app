import type { Category, TransactionType } from "@/lib/types";

export type DatetimeSource = "explicit_time" | "explicit_date" | "default_now";
export type CardStatus = "draft" | "complete" | "incomplete";
export type RequiredField = "amount" | "description";

/** One expense (DEBIT) or income (CREDIT) as the voice server sends it (VoiceExpense there). */
export type VoiceExpense = {
  tempId: string;
  type: TransactionType;
  amount: number | null;
  description: string;
  /** exactly one of categoryId / newCategoryName is set */
  categoryId: string | null;
  newCategoryName: string | null;
  datetime: string;
  datetimeSource: DatetimeSource;
};

export type VoiceCard = VoiceExpense & { status: CardStatus };

export function missingFields(card: Pick<VoiceCard, "amount" | "description">): RequiredField[] {
  const missing: RequiredField[] = [];
  if (card.amount == null || !(card.amount > 0)) missing.push("amount");
  if (!card.description.trim()) missing.push("description");
  return missing;
}

/** A locked card is complete when nothing required is missing. */
export function lockCard(card: VoiceExpense): VoiceCard {
  return { ...card, status: missingFields(card).length ? "incomplete" : "complete" };
}

export function categoryLabel(card: VoiceCard, categories: Category[] | undefined) {
  if (card.categoryId) {
    return categories?.find((c) => c.id === card.categoryId)?.name ?? "Category";
  }
  return `New: ${card.newCategoryName ?? ""}`;
}

/** The category's key, for picking an icon. */
export function categoryKeyOf(card: VoiceCard, categories: Category[] | undefined) {
  if (card.categoryId) return categories?.find((c) => c.id === card.categoryId)?.key ?? null;
  return card.newCategoryName?.toUpperCase().replace(/[^A-Z0-9]+/g, "_") ?? null;
}
