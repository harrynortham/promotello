# Fonts in the repo

`bricolage-grotesque-extrabold.ttf` is here because `next/font/google`
hands the browser a stylesheet and hands `next/og` nothing. Satori, which
draws the share images in `lib/story-image.tsx`, needs the bytes.

Pages do not use this file. They use `next/font/google` as before
(`app/layout.tsx`), so the browser still gets a subset over the CDN and
this file is only ever read on the server.

It is the variable TTF from Google Fonts, which satori renders at the one
weight the images set. Licensed under the SIL Open Font License 1.1 —
`bricolage-grotesque-OFL.txt` is that licence, kept beside the font
because the licence requires it to travel with the file.
