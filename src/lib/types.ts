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
