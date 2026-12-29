"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dayRange, thisMonth } from "@/lib/format";
import type {
  Account,
  Category,
  Currency,
  MessageResponse,
  Totals,
  Transaction,
  TransactionPage,
  TransactionType,
} from "@/lib/types";

export const queryKeys = {
  accounts: ["accounts"] as const,
  // under "accounts", so whatever invalidates the totals invalidates these too
  dayTotals: (day: string) => ["accounts", "day", day] as const,
  currencies: ["currencies"] as const,
  categories: ["categories"] as const,
  transactions: (accountId: string) => ["transactions", accountId] as const,
  allTransactions: ["transactions"] as const,
};

/** Only the list has the totals; the account mutations answer without them. */
type AccountDetails = Omit<Account, "spent" | "received" | "today">;

const PAGE_SIZE = 20;

function useSignedIn() {
  return useAuth().status === "authenticated";
}

// module-level so `select` keeps the same result between renders
const activeOnly = (accounts: Account[]) => accounts.filter((account) => account.active);

/** Every account with its spent and received during the period. */
function fetchAccounts({ from, to }: { from: Date; to: Date }) {
  return api<Omit<Account, "today">[]>(
    `/api/accounts?${new URLSearchParams({ from: from.toISOString(), to: to.toISOString() })}`,
  );
}

const NO_TOTALS: Totals = { spent: "0", received: "0" };

function totalsOf(accounts: Omit<Account, "today">[], accountId: string): Totals {
  const account = accounts.find((a) => a.id === accountId);
  return account ? { spent: account.spent, received: account.received } : NO_TOTALS;
}

/** Active accounts only, oldest first (the server's order), with this month's and today's totals. */
export function useAccounts() {
  return useQuery({
    queryKey: queryKeys.accounts,
    queryFn: async (): Promise<Account[]> => {
      const [month, today] = await Promise.all([
        fetchAccounts(thisMonth()),
        fetchAccounts(dayRange()),
      ]);
      return month.map((account) => ({ ...account, today: totalsOf(today, account.id) }));
    },
    select: activeOnly,
    enabled: useSignedIn(),
  });
}

/** One account's totals for the day `time` falls on. Nothing is fetched without a `time`. */
export function useDayTotals(accountId: string, time: string | undefined) {
  const signedIn = useSignedIn();
  const range = dayRange(time ? new Date(time) : undefined);
  return useQuery({
    queryKey: queryKeys.dayTotals(range.from.toISOString()),
    queryFn: () => fetchAccounts(range),
    select: (accounts) => totalsOf(accounts, accountId),
    enabled: signedIn && !!time,
  });
}

/** Public on the server: signup needs it before there is a session. */
export function useCurrencies() {
  return useQuery({
    queryKey: queryKeys.currencies,
    queryFn: () => api<Currency[]>("/api/currency", { auth: false }),
    staleTime: Infinity,
  });
}

export function useTransactions(accountId: string | undefined) {
  const signedIn = useSignedIn();
  return useInfiniteQuery({
    queryKey: queryKeys.transactions(accountId ?? "none"),
    queryFn: ({ pageParam }) =>
      api<TransactionPage>(
        `/api/transactions?${new URLSearchParams({
          accountId: accountId!,
          skip: String(pageParam),
          limit: String(PAGE_SIZE),
        })}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.skip + last.limit < last.total ? last.skip + last.limit : undefined,
    enabled: signedIn && !!accountId,
  });
}

export function useCreateAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { accountName: string; currencyId: string }) =>
      api<AccountDetails>("/api/accounts", { method: "POST", body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
  });
}

export function useRenameAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accountName }: { id: string; accountName: string }) =>
      api<MessageResponse<{ account: AccountDetails }>>(`/api/accounts/${id}`, {
        method: "PATCH",
        body: { accountName },
      }),
    onSuccess: ({ account }) => {
      // patch the cached list so the card updates without a refetch flash
      queryClient.setQueryData<Account[]>(queryKeys.accounts, (accounts) =>
        accounts?.map((a) => (a.id === account.id ? { ...a, ...account } : a)),
      );
    },
  });
}

export function useMergeAccounts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { source: string; target: string }) =>
      api<MessageResponse<{ account: AccountDetails }>>("/api/accounts/merge", {
        method: "POST",
        body: input,
      }),
    // the source's transactions move to the target, so its list and totals change
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allTransactions }),
      ]),
  });
}

export function useDeactivateAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      api<AccountDetails>(`/api/accounts?${new URLSearchParams({ accountId })}`, {
        method: "DELETE",
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
  });
}

/** User-pickable categories (the server hides system ones). */
export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => api<Category[]>("/api/category"),
    staleTime: 5 * 60_000,
    enabled: useSignedIn(),
  });
}

export type NewTransaction = {
  accountId: string;
  amount: number;
  type: TransactionType;
  description?: string;
  categoryKey: string;
  /** ISO; left out means now (new) or unchanged (edit) */
  time?: string;
};

type ChangedAccount = { account: { id: string } };

/** After a transaction changed: the account's list and its totals are out of date. */
function useRefreshAccount() {
  const queryClient = useQueryClient();
  return ({ account }: ChangedAccount) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions(account.id) }),
      // a new category may have been created on the fly
      queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
    ]);
}

export function useCreateTransaction() {
  return useMutation({
    mutationFn: (input: NewTransaction) =>
      api<MessageResponse<{ transaction: Transaction } & ChangedAccount>>("/api/transactions", {
        method: "POST",
        body: input,
      }),
    onSuccess: useRefreshAccount(),
  });
}

/** The row on screen was stale (edited or deleted elsewhere): fetch the real list. */
function useRefreshIfStale() {
  const queryClient = useQueryClient();
  return (error: Error) => {
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.allTransactions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts });
    }
  };
}

/** An empty description removes the note. */
export function useUpdateTransaction() {
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Omit<NewTransaction, "accountId">) =>
      api<MessageResponse<{ transaction: Transaction } & ChangedAccount>>(`/api/transactions/${id}`, {
        method: "PATCH",
        body,
      }),
    onSuccess: useRefreshAccount(),
    onError: useRefreshIfStale(),
  });
}

export function useDeleteTransaction() {
  return useMutation({
    mutationFn: (id: string) =>
      api<MessageResponse<ChangedAccount>>(`/api/transactions/${id}`, { method: "DELETE" }),
    onSuccess: useRefreshAccount(),
    onError: useRefreshIfStale(),
  });
}

/** One reviewed voice entry, expense or income. Send either categoryId or newCategoryName. */
export type NewExpense = {
  type: TransactionType;
  amount: number;
  description: string;
  time: string;
  categoryId?: string;
  newCategoryName?: string;
};

/** Saves the whole voice list at once: all of it, or nothing. */
export function useCreateExpenses() {
  return useMutation({
    mutationFn: (input: { accountId: string; expenses: NewExpense[] }) =>
      api<MessageResponse<ChangedAccount>>("/api/transactions/expenses", {
        method: "POST",
        body: input,
      }),
    onSuccess: useRefreshAccount(),
  });
}
