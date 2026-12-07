import { cn } from "@/lib/utils";

function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        "flex min-h-28 w-full resize-y rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-3 text-sm text-[#111827] outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:opacity-70",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
