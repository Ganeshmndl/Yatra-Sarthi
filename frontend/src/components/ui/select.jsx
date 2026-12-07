import { cn } from "@/lib/utils";

function Select({ className, ...props }) {
  return (
    <select
      className={cn(
        "flex h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-sm text-[#111827] outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:opacity-70",
        className,
      )}
      {...props}
    />
  );
}

export { Select };
