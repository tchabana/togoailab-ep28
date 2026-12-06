#!/usr/bin/env bash
# Publie la démo sur un Space Hugging Face (SDK Docker), avec le CLI « hf ».
# Usage : deploiement/huggingface/publier.sh <utilisateur>/<space>
# Prérequis : CLI hf installé (uv tool install huggingface_hub) et connecté (hf auth login,
# jeton avec droit d'écriture). Le Space est créé s'il n'existe pas.
set -euo pipefail
SPACE="${1:?Usage : $0 <utilisateur>/<space>}"
ICI="$(cd "$(dirname "$0")" && pwd)"
DEMO="$ICI/../../demo"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# adresse publique du Space : <utilisateur>-<space>.hf.space (minuscules, « _ » et « . » en « - »)
HOTE="$(echo "${SPACE/\//-}" | tr 'A-Z_.' 'a-z--').hf.space"

if ! SORTIE="$(hf repos create "$SPACE" --type space --sdk docker --public --no-exist-ok \
     --env "HOTES_PUBLICS=$HOTE" --secrets "JETON_EDITION=$(openssl rand -base64 24 | tr '+/' '-_' | tr -d '=')" 2>&1)"; then
  # 409 : le Space existe déjà, on met seulement le contenu à jour ; toute autre erreur arrête tout
  grep -q '409' <<<"$SORTIE" || { echo "$SORTIE" >&2; exit 1; }
  echo "Space déjà existant : contenu mis à jour, variables inchangées."
fi

# la démo, sans dépendances ni données locales, et la fiche du Space
tar -C "$DEMO" --exclude=node_modules --exclude=data --exclude=processes/.history \
  --exclude='processes/*.svg' --exclude=docs -cf - . | tar -C "$TMP" -xf -
cp "$ICI/README.md" "$TMP/README.md"

hf upload "$SPACE" "$TMP" . --type space --commit-message "Publier la démo guichet BPMN"
echo "Publié : https://huggingface.co/spaces/$SPACE (application : https://$HOTE)"
echo "Construction en cours, compter 2 à 4 minutes avant que la démo réponde."
