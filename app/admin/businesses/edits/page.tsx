import { redirect } from "next/navigation";

// The edits live in To read now, beside the new pages: they are the
// same job -- somebody should see what a live place changed -- and
// two lists meant doing it twice.
export default function AdminEditsPage() {
    redirect("/admin/review?tab=edits");
}
