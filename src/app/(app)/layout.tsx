import { AuthGate } from "@/components/auth/auth-gate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AuthGate mode="user">{children}</AuthGate>;
}
