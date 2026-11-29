import * as React from "react"
import { cn } from "cn"

// The same field as Input, taller and resizable, which is how the
// contact mockup draws it.

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-[140px] w-full resize-y rounded-[14px] border-2 border-brand-ink bg-white px-4 py-3.5 text-base text-brand-ink transition-colors outline-none placeholder:text-brand-ink/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
