#!/usr/bin/env bash
# Publie data/generated. Usage : bash scripts/publier.sh "message"
git config user.name "geowatch-agent"
git config user.email "geowatch-agent@users.noreply.github.com"
git add data/generated || exit 1
if git diff --cached --quiet; then echo "Rien de nouveau"; exit 0; fi
git commit -m "$1" || exit 1
# Un dossier a pu être publié pendant la collecte : on se replace dessus avant d'envoyer.
for essai in 1 2 3; do
  git pull --rebase origin "$GITHUB_REF_NAME" && git push && exit 0
  git rebase --abort 2>/dev/null || true
  sleep 10
done
echo "Publication impossible après trois essais"
exit 1
