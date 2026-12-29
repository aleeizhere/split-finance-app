// Shapes returned by split-finance-server. Prisma Decimal fields arrive as strings.

export type User = {
  id: string;
  email: string;
  name: string;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuthResponse = {
  user: User;
  accessToken: string;
};

export type Currency = {
  id: string;
  code: string;
  name: string;
  symbol: string;
};

/** Money out and in during some period. */
export type Totals = { spent: string; received: string };

export type Account = {
  id: string;
  /** stored lowercase by the server; display with titleCase() */
  accountName: string;
  /** money out and in during the current month */
  spent: string;
  received: string;
  /** the same for today; added by useAccounts, the server sends one period at a time */
  today: Totals;
  currencyId: string;
  active: boolean;
  mergedWith: string | null;
  currency: Currency;
};

export type TransactionType = "DEBIT" | "CREDIT";

export type Transaction = {
  id: string;
  amount: string;
  type: TransactionType;
  description: string | null;
  time: string;
  /** isSystem: written by the server itself (account merges), can't be edited or deleted */
  category: { id: string; name: string; key: string | null; isSystem: boolean };
};

export type TransactionPage = {
  items: Transaction[];
  total: number;
  skip: number;
  limit: number;
};

/** Mutations that answer with a human summary, e.g. merge and rename. */
export type MessageResponse<T> = { message: string } & T;

export type Category = { id: string; name: string; key: string };
