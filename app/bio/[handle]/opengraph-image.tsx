import { handleShareImage } from "@/lib/business-share";

// The link preview when a shop's page is shared. /@handle is the page
// now, so the picture has to come from here rather than from the
// address that redirects to it.
export const alt = "A business on Promotello";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function BioOpenGraphImage({
    params,
}: {
    params: Promise<{ handle: string }>;
}) {
    const { handle } = await params;

    return handleShareImage(handle, "place");
}
