# VOLT — project page

Static project page for **VOLT: 3D Medical Foundation Model for Volumetric Latent Tokenization**.
Plain HTML/CSS/JS, no build step, no external CDNs, so it runs as-is on GitHub Pages.

## Folder layout

```
index.html              the page
assets/css/style.css    all styling
assets/css/fonts.css    Inter, Space Grotesk, JetBrains Mono (SIL OFL 1.1), inlined so they load even from disk
assets/js/main.js       nav, overview diagram, task tabs, swipe sliders, quiz, reports, body map, BibTeX copy
assets/js/wordmark.js   "VOLUMETRIC LATENT TOKENIZATION" compressing into the VOLT wordmark (click to replay)
assets/js/turntable.js  hero: 3D rendering of a spine CT, ground truth vs VOLT, drag to rotate
assets/js/demos.js      Depth Shuffle game, ABSQ 2-D demo, Stage-2 diagram animation
assets/js/recon.js      slice viewer for the supplementary videos + synced coronal/sagittal views
assets/video/           supplementary reconstruction videos, trimmed and re-encoded for the web
assets/img/             paper figures, logos, 3D turntable sprites, reformatted planes, body map, social preview
assets/paper/VOLT.pdf   the paper
```

Page outline: 01 Overview · 02 Motivation · 03 Method (3.1 Stage 1, 3.2 Stage 2) ·
04 Results (4.1 Reconstruction, 4.2 Downstream tasks) · 05 Pretraining data · 06 Citation.

## Publish on GitHub Pages

The paper lists the page at `https://plan-lab.github.io/projects/volt/`.

**Into the lab site (plan-lab.github.io):** copy everything in this folder into `projects/volt/`
of the `plan-lab.github.io` repository, commit and push. All paths are relative, so the page
works from any sub-folder. If the lab site is a Jekyll theme that already generates
`/projects/...` pages from a collection, check that nothing else claims `projects/volt/`.

**As its own repository:** create a repo (e.g. `volt`), push these files to `main`, then
Settings → Pages → *Deploy from a branch* → `main` / `(root)`. The page appears at
`https://<user-or-org>.github.io/volt/`. The empty `.nojekyll` file tells Pages to serve the
files untouched.

## Preview locally

Double-click `index.html`: everything, including the 3D hero and the ABSQ animation, works
straight from disk. No WebGL, no server, no external requests. If you prefer a local server:

```bash
cd volt
python3 -m http.server 8000
# open http://localhost:8000
```

## Things to fill in

| What | Where in `index.html` |
| --- | --- |
| arXiv link | the `arXiv` button: replace `href="#"`, delete `aria-disabled="true" data-todo="arxiv"` and the `<span class="soon">soon</span>` |
| Code link | the `Code` button: same as above (`data-todo="code"`) |
| BibTeX | the `<pre id="bibtex">` block: switch to `@article`/`@inproceedings` once there is an arXiv ID or venue |
| Social preview URLs | `og:url`, `og:image`, `twitter:image` in `<head>` use the plan-lab.github.io address; change them if the page lives elsewhere |

The PDF is about 24 MB. Once the paper is on arXiv you can point both `Paper` buttons at the
arXiv PDF and delete `assets/paper/` to keep the repository small.

## Notes on the interactive pieces

- **Hero 3D view**: the spine CT from the supplementary video (ground truth and VOLT reconstruction)
  volume-rendered offline from 40 angles into two image sprites. Drag the image to rotate, drag the
  handle to compare. No WebGL needed.
- **Wordmark**: the full name in small caps compresses into V-O-L-T, the way VOLT compresses a volume
  into compact tokens. Click it to replay.
- **Depth Shuffle**: a coronal reformat of the same scan split into 12 depth slabs; visitors swap
  slabs or let the animation restore the order.
- **ABSQ**: a 2-D toy. Each block snaps the remaining residual to a ±1 corner code at half the
  previous step size, so the arrows walk toward the target latent z. Labelled as a toy on the page.
- **Reconstruction viewer**: composites the ground-truth panel and the chosen method's panel of each
  supplementary video, with a draggable divider and a slice scrubber. The coronal and sagittal views
  below it are reformatted from the same videos and follow the selected scan, method, divider and slice.
- **Pretraining data**: the body illustration from the appendix figure with the seven regions; hover a
  region for its modality, volume count and source datasets.
- Respects `prefers-reduced-motion`; animations pause when off-screen.

Figures and qualitative results come from the paper. Fonts are under the SIL Open Font License
(`assets/fonts/LICENSE-OFL.txt`).
