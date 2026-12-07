import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[#2563EB] text-white shadow-sm hover:bg-blue-700",
        outline:
          "border border-[#E5E7EB] bg-white text-slate-700 shadow-sm hover:border-blue-200 hover:bg-slate-50 hover:text-blue-700",
        ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
        secondary: "bg-blue-50 text-blue-700 hover:bg-blue-100",
        white: "bg-white text-blue-700 shadow-sm hover:bg-blue-50",
      },
      size: {
        default: "px-5",
        sm: "px-4 text-sm",
        lg: "min-h-12 px-6 text-base",
        icon: "size-11 min-h-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({ className, variant, size, ...props }) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button };
