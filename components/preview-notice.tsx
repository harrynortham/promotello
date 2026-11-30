import { FiEye } from "react-icons/fi";
import { Alert, AlertDescription } from "@/components/ui/alert";

// Shown to a business's own team when they view its page or an offer before
// it's approved. Nobody else can load these pages until then (RLS).
export function PreviewNotice({ what }: { what: "business" | "offer" }) {
    return (
        <Alert kind="warning" className="mb-6"><AlertDescription>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold">
                <FiEye aria-hidden="true" />
                Preview
            </span>
            <p className="min-w-0 flex-1">
                {what === "business"
                    ? "This is how your page will look. Only you and your team can see it until our team approves it."
                    : "This is how your offer will look. Only you and your team can see it until it's approved, and it can't be claimed yet."}
            </p>
        </AlertDescription></Alert>
    );
}
