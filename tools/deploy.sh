#!/bin/sh
# Publishes site/ as the gh-pages branch of origin, as one commit without history.
set -e
cd "$(dirname "$0")/.."
from=$(git rev-parse --short HEAD) git=$(git rev-parse --absolute-git-dir)
touch site/.nojekyll
export GIT_INDEX_FILE="$git/site-index"
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
git --work-tree=site add -A -f .
commit=$(git commit-tree -m "Site built from $from" "$(git write-tree)")
git push --force origin "$commit:refs/heads/gh-pages"
