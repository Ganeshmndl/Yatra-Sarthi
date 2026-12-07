import { HeartHandshake } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

function Brand({ to = "/", className, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label="Yatra Saarthi home"
      className={cn(
        "inline-flex min-h-11 min-w-0 shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2",
        className,
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#2563EB] text-white">
        <HeartHandshake className="size-5" />
      </span>
      <span className="whitespace-nowrap text-base font-extrabold tracking-tight sm:text-lg">
        <span className="text-[#111827]">Yatra </span>
        <span className="text-[#2563EB]">Saarthi</span>
      </span>
    </Link>
  );
}

export default Brand;
