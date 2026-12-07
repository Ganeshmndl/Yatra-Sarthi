import { cn } from "@/lib/utils";

function Card({ className, ...props }) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#E5E7EB] bg-white text-[#111827] shadow-[0_8px_24px_-18px_rgba(15,23,42,0.28)]",
        className,
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }) {
  return <div className={cn("p-6", className)} {...props} />;
}

export { Card, CardContent };
