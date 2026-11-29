import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

// The field, as the mockups draw it (docs/restyle/mockups,
// 19-register-desktop.html and 29-contact.html): 54px tall, a 2px ink
// border, a 14px radius, white inside, 16px text at every width.
//
// Here rather than on each form, so a field looks the same whether it
// is on /login, /contact, the register flow or a dashboard screen.

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "min-h-[54px] w-full min-w-0 rounded-[14px] border-2 border-brand-ink bg-white px-4 py-1 text-base text-brand-ink transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-brand-ink/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
