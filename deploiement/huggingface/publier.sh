#!/usr/bin/env bash
# Publie la démo sur un Space Hugging Face (SDK Docker).
# Usage : deploiement/huggingface/publier.sh <utilisateur>/<space>
# Prérequis : le Space existe (huggingface.co/new-space, SDK « Docker », modèle vide) et
# git sait s'y authentifier (jeton d'accès Hugging Face avec droit d'écriture).
set -euo pipefail
SPACE="${1:?Usage : $0 <utilisateur>/<space>}"
ICI="$(cd "$(dirname "$0")" && pwd)"
DEMO="$ICI/../../demo"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

git clone --depth 1 "https://huggingface.co/spaces/$SPACE" "$TMP/space"
cd "$TMP/space"
command -v git-lfs >/dev/null || { echo "Installer git-lfs d'abord (le Hub refuse les binaires hors LFS)."; exit 1; }
# on garde le .gitattributes du Space ; les polices passent par LFS
git ls-files | grep -vx .gitattributes | xargs -r git rm -q
git lfs install --local >/dev/null
git lfs track "*.woff" "*.woff2" "*.ttf" "*.eot" >/dev/null
# la démo, sans dépendances ni données locales, et la fiche du Space
tar -C "$DEMO" --exclude=node_modules --exclude=data --exclude=processes/.history \
  --exclude='processes/*.svg' --exclude=docs -cf - . | tar -xf -
cp "$ICI/README.md" README.md
git add -A
git commit -qm "Publier la démo guichet BPMN" || { echo "Rien à publier."; exit 0; }
git push
echo "Publié. Dans les réglages du Space, ajouter les secrets JETON_EDITION et HOTES_PUBLICS."
