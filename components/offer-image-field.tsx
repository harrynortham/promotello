"use client";

import { ImagePicker } from "@/components/image-picker";

// Every offer carries a picture of its own. A listing is a wall of
// photographs, and a card without one is a flat tile beside them.
//
// Written before the editor was rebuilt from mockup 57, which dropped
// it -- so for months no business could put a photo on an offer, while
// every card was drawn around one and all 35 offers in the database had
// one. Reconnected, and no longer marked required: a photo nobody has
// to hand should not stop an offer going up, least of all the first
// one, which gets written on the last step of setup. The card has a
// gradient for the empty case and always did.
export function OfferImageField({
    savedImageUrl = null,
    disabled = false,
    error,
    onChange,
    onRemove,
}: {
    // An image already on the offer, when one is being edited.
    savedImageUrl?: string | null;
    disabled?: boolean;
    error?: string;
    onChange: (file: File | null, previewUrl: string | null) => void;
    onRemove?: () => void;
}) {
    return (
        <ImagePicker
            id="image"
            // The offer editor is ink; the picker's quiet text was
            // written for the cream screens and is 1.1:1 here.
            surface="ink"
            // The offer editor is ink; the picker's quiet text was
            // written for the cream screens and is 1.1:1 here.
            label="A photo"
            hint="Optional, and worth it: a card with a photo gets looked at. Landscape JPG, PNG or WebP, and you can zoom and reposition it next."
            aspect={16 / 10}
            maxSize={1600}
            convertToJpeg
            imageUrl={savedImageUrl}
            // Cropped in a dialog: in a form this long, people were
            // choosing a photo and walking on without confirming it.
            modal
            disabled={disabled}
            error={error}
            onChange={onChange}
            onRemove={onRemove}
        />
    );
}
