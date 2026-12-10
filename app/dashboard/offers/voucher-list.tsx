import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// What the offers pages say when the wallet will not load.
//
// This file used to hold the pieces of those pages as well -- a
// header, a filter, a compact card, a grid, an empty state and a
// loading state. Every one of them had stopped being rendered, and
// the compact card was a third hand-drawn offer card sitting next to
// the two that were. They went with the rebuild (77, 220); what is
// left is the one thing still drawn.
export function WalletError() {
    return (
        <Alert kind="error">
            <AlertTitle>We couldn’t load your vouchers</AlertTitle>
            <AlertDescription>Please refresh the page and try again.</AlertDescription>
        </Alert>
    );
}
