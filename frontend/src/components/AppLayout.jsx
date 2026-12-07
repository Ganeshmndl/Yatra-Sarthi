import AppHeader from "@/components/AppHeader";
import { cn } from "@/lib/utils";

function AppLayout({
  children,
  headerProps,
  className,
  contentClassName,
  contained = false,
}) {
  return (
    <main className={cn("min-h-screen bg-[#F8FAFC] text-[#111827]", className)}>
      <AppHeader {...headerProps} />
      {contained ? (
        <div
          className={cn(
            "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8",
            contentClassName,
          )}
        >
          {children}
        </div>
      ) : (
        <div className={contentClassName}>{children}</div>
      )}
    </main>
  );
}

export default AppLayout;
