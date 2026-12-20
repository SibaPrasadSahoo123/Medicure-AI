# Landing-page hero image credits

## doctor-photo.jpg (primary hero physician)
- Source: Unsplash — https://unsplash.com
- CDN asset id: `photo-1612349317150-e413f6a5b16d`
- License: Unsplash License (https://unsplash.com/license) — free for
  commercial and non-commercial use; no attribution required, provided here
  as good practice. Photograph is a real professional physician portrait.

## doctor-photo-alt.jpg (fallback physician)
- Source: Unsplash — https://unsplash.com
- CDN asset id: `photo-1622253692010-333f2da6031d`
- License: Unsplash License.

## doctor-illustration.svg
- Authored in-repo vector physician (kept only as a rollback asset; the hero
  no longer references it).

## Swapping the hero physician
Replace `public/doctor-photo.jpg` with any licensed photograph of your
choice (same filename). For a transparent-background PNG or WebP, keep the
same filename/extension and update the `SOURCES` list in
`client/src/components/landing/HeroDoctor.tsx`. The component always renders
the image with `object-fit: contain` and never distorts it.
