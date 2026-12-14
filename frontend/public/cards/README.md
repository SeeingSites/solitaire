# Card art

The 52 card faces in this folder are bundled with the game so they load from the
app itself, with no CDN, and keep working offline.

- Source: https://github.com/hayeah/playing-cards-assets, folder `svg-cards/`
- Upstream commit: `1e4497c05c3da9956c9f517bd386e9a7090ff7fa` (2018-11-10), the tip of
  `master` when the files were copied on 2026-12-14. The game previously loaded the same
  files from jsDelivr at `@master`.
- Copied unchanged; only the 52 `<rank>_of_<suit>.svg` files the game uses are included
  (no jokers).
- License: MIT, Copyright (c) 2018 Howard Yeh; see `LICENSE` in this folder. The
  artwork itself comes from the public-domain Vector Playing Cards project
  (code.google.com/p/vector-playing-cards).
