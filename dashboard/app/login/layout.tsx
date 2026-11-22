import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in with Google to save each match result to your profile.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
