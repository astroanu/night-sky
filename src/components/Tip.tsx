import type { ReactNode } from "react";

/** CSS tooltip shown on hover and keyboard focus. The child keeps its own aria-label. */
export default function Tip({ label, side = "bottom", children }: { label: string; side?: "top" | "bottom"; children: ReactNode }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="presentation"
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/90 px-2 py-1 text-xs text-white opacity-0 shadow-lg transition-opacity delay-300 duration-150 group-focus-within:opacity-100 group-hover:opacity-100 max-sm:hidden ${
          side === "top" ? "bottom-full mb-2" : "top-full mt-2"
        }`}
      >
        {label}
      </span>
    </span>
  );
}
