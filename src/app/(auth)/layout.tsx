import { LanguageToggle } from "@/components/layout/language-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-1 items-center justify-center bg-background px-4">
      <div className="absolute end-4 top-4">
        <LanguageToggle />
      </div>
      {children}
    </div>
  );
}
