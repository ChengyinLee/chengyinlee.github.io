# chengyinlee.github.io

Personal academic homepage of **Chengyin Li**, AI Researcher,
Department of Radiation Oncology, Henry Ford Health.

Live site: https://chengyinlee.github.io

## How it's built
A custom single-page design on **Jekyll** (deploys natively via GitHub Pages).
Almost all content lives in plain data files — no need to touch HTML/CSS to update it.

| To update… | Edit |
|---|---|
| Bio / intro | `_pages/about.md` |
| Name, title, links, headline metrics | `_config.yml` (`author:` and `metrics:`) |
| The one sentence under the name | `blurb` in `_config.yml` |
| Short bio for talk hosts, next to Contact | `bio` in `_config.yml` |
| Selected papers (text, authors, figure, links; the first two get large cards, the rest are rows) | `_data/featured.yml` |
| Full publication list and filter topics | `_data/publications.yml` (`short` is the label on the left when the venue name is long) |
| News feed | `_data/news.yml`. The three newest items with a `card` name become the large cards; give each one `short`, `links` and `art` (`blocks`, `contour` or `slices`, drawings in `_includes/news/`) |
| Awards | `_data/awards.yml` (`title`, and `org` for the line below) |
| Peer review / service | `_data/service.yml` |
| Talks and oral papers | `_data/talks.yml` |
| Education / experience | `_data/education.yml`, `_data/experience.yml` |
| "Questions I work on" | `_data/research.yml` |
| The five steps of the research figure, and future directions | `_data/program.yml` |
| One extra line under the title (hidden when empty) | `availability` in `_config.yml` |
| CV PDF | replace `chengyin_cv.pdf` at the repo root |

## Design files
| File | What it does |
|---|---|
| `_layouts/default.html` | The whole page |
| `assets/css/style.css` | All styles, light and dark |
| `assets/js/atlas.js` | The 3D scan at the top (plain WebGL2, no library). Shows `still.webp` if 3D is not available |
| `assets/js/story.js` | The research figure with five steps |
| `assets/js/site.js` | Menu, theme, publication filters and chart, figure zoom, copy buttons |
| `404.html` | The page people see when an address is wrong |
| `assets/anatomy/` | Data for both figures. Source and licence in `CREDITS.txt`, rebuild scripts in `tools/anatomy/` |
| `assets/fonts/instrument-sans*` | The typeface, served from this site (SIL Open Font License) |

When you add a selected paper, give its picture's width and height in `image_size`, so the page does not jump while it loads.
A wide diagram is hard to read on a small card: `thumb` and `thumb_size` show one part of it, and a click still opens the whole figure.

## Run locally
```bash
bundle install
bundle exec jekyll serve   # http://localhost:4000
```

## Optional: live-updating citation count
The headline **Citations** number is static (`metrics.citations` in `_config.yml`).
To make it auto-update from Google Scholar, enable the included
`google_scholar_crawler/` with a scheduled GitHub Action and a free
[SerpAPI](https://serpapi.com) key stored as the repo secret `GOOGLE_SCHOLAR_API`.
Then set `metrics.auto: true` in `_config.yml`, and the page reads the count from the
`google-scholar-stats` branch. Until then the static value is shown.

## Credits
Original template based on [acad-homepage](https://github.com/RayeRen/acad-homepage); redesigned 2026.
