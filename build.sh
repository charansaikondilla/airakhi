#!/usr/bin/env bash
# Builds dist/ — the exact folder that gets served, on both hosts.
#
# Called by .github/workflows/deploy-pages.yml (GitHub Pages) and by
# netlify.toml's build command (Netlify). One script rather than two copies,
# so the two deploys can never drift into serving different files.
#
# Also runnable by hand: ./build.sh — then drag the resulting dist/ folder
# into app.netlify.com/drop for a deploy with no Git connection at all.
set -euo pipefail
cd "$(dirname "$0")"

# Every .glb both HTML files load at runtime — see the README's "Where to
# plug in your own assets" and each file's own RAKHI_MODEL_URL /
# PENDANT_STYLES entries. One list, reused below for copying, for the
# per-file headers, and for the completeness check — so adding a model
# here is the only edit needed to ship it.
GLBS=(rakhi-1.glb rakhi-2.glb butterfly-rakhi.glb
      spidey-rakhi.glb tiger-rakhi.glb panda-rakhi.glb
      dragon-rakhi.glb legacy-rakhi.glb paradise-rakhi.glb
      signature-rakhi.glb warrior-rakhi.glb
      object_0.glb)

rm -rf dist
mkdir -p dist

# The app itself, served both as the site root and under its own name
# (some links/bookmarks may point at the filename directly).
cp ar_rakhi_premium.html dist/index.html
cp ar_rakhi_premium.html dist/ar_rakhi_premium.html
cp ar_rakhi_link.html dist/ar_rakhi_link.html

# SEO/AEO/GEO: crawler + answer-engine discovery files. robots.txt points at
# sitemap.xml; llms.txt is the emerging llmstxt.org convention some AI
# crawlers (ChatGPT, Perplexity) read directly for a concise site summary.
cp robots.txt dist/robots.txt
cp sitemap.xml dist/sitemap.xml
cp llms.txt dist/llms.txt

cp "${GLBS[@]}" dist/

# Only git-tracked assets. The folder also collects personal test captures
# and bug-report screenshots, which .gitignore keeps out of the repo — a
# hand-run build would otherwise publish them, unlike CI's clean checkout.
mkdir -p dist/assets
if git rev-parse --git-dir >/dev/null 2>&1; then
  git ls-files -z assets | xargs -0 -I{} cp {} dist/assets/
else
  cp assets/* dist/assets/
fi

# GitHub Pages runs everything through Jekyll by default, which ignores
# files/folders starting with "_" — harmless here today, but this is the
# standard guard against it silently mangling a future asset named that way.
touch dist/.nojekyll

# Custom domain for the GitHub Pages deploy. With an Actions-based deploy
# (see deploy-pages.yml) GitHub does not commit a CNAME file for us, so the
# published artifact must carry it or the custom domain gets dropped on the
# next deploy. Netlify ignores this file, so shipping it in dist/ is safe
# for both hosts. Keep it in sync with Settings → Pages → Custom domain.
#
# Must be the www form: the bare apex was fighting a stale Pages site that
# still claimed www.airakhi.online, producing an apex<->www 301 loop
# (ERR_TOO_MANY_REDIRECTS). With www as the canonical Pages domain, GitHub
# serves www and 301s the apex to it in a single hop. The apex A records
# (185.199.108-111.153) and the www CNAME -> charansaikondilla.github.io
# both stay as they are.
printf 'www.airakhi.online\n' > dist/CNAME

# Netlify reads headers from netlify.toml on a Git-connected deploy, but a
# drag-and-drop deploy of this folder alone never sees that file — Netlify
# reads _headers from the published root instead, so the rules ship inside
# dist/ too.
#
# Each .glb is listed by its own exact path rather than a "/*.glb" glob:
# Netlify's path matching is built around trailing splats ("/assets/*"),
# and an extension glob is not a documented form — it would fail silently,
# which is the one failure mode worth designing out of a deploy nobody is
# watching. Explicit paths always match.
{
  for glb in "${GLBS[@]}"; do
    printf '/%s\n' "$glb"
    printf '  Content-Type: model/gltf-binary\n'
    printf '  Cache-Control: public, max-age=31536000, immutable\n\n'
  done
  printf '/*\n  Access-Control-Allow-Origin: *\n'
} > dist/_headers

required=(dist/index.html dist/ar_rakhi_premium.html dist/ar_rakhi_link.html
          dist/assets dist/.nojekyll dist/_headers dist/CNAME
          dist/robots.txt dist/sitemap.xml dist/llms.txt)
for glb in "${GLBS[@]}"; do required+=("dist/$glb"); done
for f in "${required[@]}"; do
  if [ ! -e "$f" ]; then
    echo "::error::missing from dist/: $f" >&2
    exit 1
  fi
done

echo "dist/ built — all required files present:"
ls -la dist/
