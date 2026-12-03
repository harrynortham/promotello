# Promotello house photo filter

One filter, with the same settings on every photograph, so photos from different photographers look like one set. First used on the home page photos on 2 December 2026, then on How it works, Features and the Instagram post templates.

## What it does, in plain words

1. **Calms the colour.** Saturation is reduced to about 62% of the original, so no photo shouts.
2. **Warms it slightly.** Red is nudged up by 3% and blue down by 6%.
3. **Pulls it toward the brand's two neutrals.** Shadows lean toward ink (`#151412`) and highlights toward cream (`#F4F0E6`). This is a 30% blend with a two-tone version of the photo, so it tints without turning the photo into a duotone.
4. **Lifts the blacks a little**, about 3%, so the darkest areas are soft ink and not pure black.
5. **Adds light film grain**, about 1.2%.

The photo stays sharp. There is no blur.

## Rules for using it

- **Same settings every time.** Do not adjust it per photo; the sameness is the point.
- **Promotello artwork goes in after the filter.** When a phone screen, a poster or a stamp card is placed into a photo, filter the photo first and add the artwork second, so lime, coral and the other brand colours stay at full strength. The artwork should be the brightest thing in the picture.
- **Text over a photo still needs a dark tint.** On the Instagram post templates the filtered photo sits under a layer of ink at 25% to 55% so the words read clearly. That tint is part of the template, not part of the filter.
- **Blur is a different tool.** A blurred background is for a place's page that has no photos of its own. Real photographs get this filter and no blur.
- **Do not run it twice** on the same photo. Always start from the original.

## The exact recipe

Work on each pixel with red, green and blue as numbers from 0 to 1.

1. Brightness `L = 0.299 × R + 0.587 × G + 0.114 × B`
2. Saturation: each channel becomes `L + (channel − L) × 0.62`
3. Warmth: multiply red by `1.03`, green by `1.00`, blue by `0.94`
4. Two-tone: `S = L² × (3 − 2 × L)` (a smooth S-curve of the original brightness), then `tone = ink + (cream − ink) × S`, where ink is `#151412` and cream is `#F4F0E6`
5. Blend: `result = 0.70 × (step 3) + 0.30 × tone`
6. Lift: `result = 0.03 + 0.97 × result`
7. Grain: add random noise with a spread of `0.012`, the same amount on all three channels of a pixel
8. Clamp to the range 0 to 1 and save as JPEG at quality 84 to 86

## The code used (Python, with Pillow and NumPy)

```python
from PIL import Image
import numpy as np

INK = np.array([21, 20, 18.0])       # #151412
CREAM = np.array([244, 240, 230.0])  # #F4F0E6

def house_filter(image):
    a = np.asarray(image.convert("RGB"), float) / 255
    L = (a * [0.299, 0.587, 0.114]).sum(-1, keepdims=True)
    a = L + (a - L) * 0.62                      # calmer colour
    a = a * np.array([1.03, 1.0, 0.94])         # slightly warm
    Lc = np.clip(L, 0, 1)
    S = Lc * Lc * (3 - 2 * Lc)                  # smooth S-curve
    tone = (INK + (CREAM - INK) * S) / 255      # ink shadows, cream highlights
    a = a * 0.70 + tone * 0.30                  # 30% toward the two-tone
    a = 0.03 + a * 0.97                         # lift the blacks
    grain = np.random.default_rng(7).normal(0, 0.012, a.shape[:2])
    a = a + grain[..., None]                    # light film grain
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8"))

house_filter(Image.open("original.jpg")).save("filtered.jpg", quality=85, optimize=True)
```

## Doing it by hand in a photo editor

There is no exact preset for this, but these settings get close in Lightroom or Photoshop. Treat them as a starting point and compare against a photo already filtered:

- Saturation about −38
- Temperature a little warmer
- Blacks raised slightly
- Split toning or colour grading: shadows toward a warm near-black, highlights toward a warm cream, at low strength
- Grain: light

## Where it has been used

- Home page photos: `docs/restyle/mockups/home-photos/` (mockups 164 and 165)
- How it works hero photo (mockups 166 and 167)
- Features street photo (mockups 168 and 169)
- Instagram post templates: `docs/restyle/mockups/photos/post-01…` to `post-06…` (mockups 11 to 16)
