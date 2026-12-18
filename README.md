# Cinematic Decisions

https://cinematic-decisions.github.io

Directing decisions from film scenes, each with what was changed and why, coded with a design space for directing. Companion data for *Towards Cinematic-Driven Design: A Design Space of Cinematic Decisions for Video Authoring* (Hye-Young Jo, David Ledo, Hilmar Koch, George Fitzmaurice, Frederik Brudy).

## Contents

- `data/decisions.json`, `data/decisions.csv`: the 163 decisions with their codes, source, location, a short quote, and the path and credit of their film frame. `intent_basis` says, for each intent in order, whether it is `stated` by a maker of the film or `inferred` by the author of the source. `effect_basis` says, for each effect in order, whether it is `measured` (the source shows viewer data for the scene) or `described`.
- `data/codebook.json`: the codebook, 6 aspects and 45 codes.
- `data/sources.json`: the 64 works the decisions come from.
- `data/codebook_sources.json`: the 154 works the codebook was built from.
- `assets/stills/`: film frames, one per decision where a clean frame was available.
- `index.html`, `app.js`, `style.css`, `header.css`, `footer.css`, `flow/`: the website. The first page (About) is the project page.
- `assets/home/`, `assets/authors/`: the teaser figure, the Flow preview, and the authors' photos on the first page.

## Copyright

© 2026 Autodesk, Inc. All rights reserved, except where otherwise noted.

Film frames and quoted passages are third-party materials. They belong to their respective copyright holders and are not covered by the project's copyright. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
