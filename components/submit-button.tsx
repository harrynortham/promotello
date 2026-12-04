"use client";

import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

type SubmitButtonProps = {
    children: React.ReactNode;
    pendingLabel: string;
    // The same eight as Button's, and required for the same reason: the
    // button that finishes a form is ink on cream and lime on ink, and
    // which one it is depends on the page rather than on a default.
    variant: React.ComponentProps<typeof Button>["variant"];
    size?: React.ComponentProps<typeof Button>["size"];
    block?: React.ComponentProps<typeof Button>["block"];
    className?: string;
    name?: string;
    value?: string;
    // Separate from pending: a button that cannot be pressed at all,
    // like Send with no sender configured.
    disabled?: boolean;
};

export function SubmitButton({
    children,
    pendingLabel,
    variant,
    size,
    block,
    className,
    name,
    value,
    disabled = false,
}: SubmitButtonProps) {
    const { pending } = useFormStatus();

    return (
        <Button
            type="submit"
            name={name}
            value={value}
            variant={variant}
            size={size}
            block={block}
            // The spinner the mockup draws for a button that is working,
            // beside the word that says so. Already disabled while
            // pending, so the same form cannot be sent twice.
            busy={pending}
            disabled={disabled}
            className={className}
        >
            {pending ? pendingLabel : children}
        </Button>
    );
}
