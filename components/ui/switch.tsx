"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "cn"

const SIZES: Record<"sm" | "default" | "lg", React.CSSProperties> = {
  sm: {
    "--switch-h": "14px",
    "--switch-w": "24px",
    "--switch-p": "0px",
    "--switch-thumb": "12px",
    "--switch-travel": "calc(100% - 2px)",
  } as React.CSSProperties,
  default: {
    "--switch-h": "18.4px",
    "--switch-w": "32px",
    "--switch-p": "0px",
    "--switch-thumb": "16px",
    "--switch-travel": "calc(100% - 2px)",
  } as React.CSSProperties,
  lg: {
    "--switch-h": "30px",
    "--switch-w": "56px",
    "--switch-p": "2px",
    "--switch-thumb": "24px",
    "--switch-travel": "26px",
    "--switch-off": "#4A463F",
  } as React.CSSProperties,
};

function Switch({
  className,
  size = "default",
  style,
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default" | "lg"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      // The numbers come from here rather than from a
      // data-[size=lg]: class, so a caller can override one by
      // passing the same variable: they merge, where two classes
      // would have fought over specificity and tailwind-merge would
      // not have seen them as the same property. Three of them
      // caught me on the account pages before I noticed the pattern.
      style={{ ...SIZES[size], ...style }}
      className={cn(
        "peer group/switch relative inline-flex shrink-0 items-center rounded-full border border-transparent transition-all outline-none group-has-[:focus-visible]/field-label:border-transparent group-has-[:focus-visible]/field-label:ring-0 after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 h-(--switch-h) w-(--switch-w) p-(--switch-p) data-unchecked:bg-(--switch-off,var(--color-input)) dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:bg-(--switch-on,var(--color-primary)) dark:data-unchecked:bg-input/80 data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block rounded-full bg-background ring-0 transition-transform group-data-[size=lg]/switch:data-checked:bg-(--switch-knob,var(--color-brand-ink)) group-data-[size=lg]/switch:data-unchecked:bg-(--switch-knob,#A8A39A) size-(--switch-thumb) data-checked:translate-x-(--switch-travel) dark:data-checked:bg-primary-foreground group-data-[size=default]/switch:data-unchecked:translate-x-0 group-data-[size=sm]/switch:data-unchecked:translate-x-0 dark:data-unchecked:bg-foreground"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
