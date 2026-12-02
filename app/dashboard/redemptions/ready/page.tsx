import { permanentRedirect } from "next/navigation";

export default function Moved() {
    permanentRedirect("/dashboard/offers/ready");
}
