#!/bin/bash
#
# Vérifie, sans rien lancer qui écrive, ce qui se vérifie de la pratique des scripts de mise en place (voir
# docs/pratiques.md, « Les scripts de mise en place ») : chaque .ps1 porte un BOM UTF-8 ; chaque script bash qui source
# lib/ecritures-confirmees.sh se lit sous bash 3.2, passe shellcheck s'il est installé, et répond à --aide sans rien
# demander. Il ne juge ni le bandeau ni les confirmations : la revue s'en charge.
#
# Usage : scripts/verifier-scripts-de-mise-en-place.sh [dossier…]   (défaut : scripts)
# À lancer dans le workflow des demandes de fusion, sur un runner macOS (/bin/bash y est en 3.2).
#
# Copie du gabarit ssk-it/claude-config, skills/initialiser-projet/references/gabarits.

set -euo pipefail
export LC_ALL=C

[ $# -gt 0 ] || set -- scripts
echecs=0
echec() { echo "✗ $*"; echecs=$((echecs + 1)); }

while IFS= read -r -d '' f; do
    [ "$(head -c3 "${f}" | od -An -tx1 | tr -d ' \n')" = "efbbbf" ] || echec "${f} : pas de BOM UTF-8 (PowerShell 5.1 le lirait en ANSI)"
done < <(find "$@" -name '*.ps1' -print0)

while IFS= read -r -d '' f; do
    grep -q 'lib/ecritures-confirmees.sh' "${f}" || continue
    /bin/bash -n "${f}" || { echec "${f} : ne se lit pas sous /bin/bash ($(/bin/bash -c 'echo ${BASH_VERSION}'))"; continue; }
    if command -v shellcheck >/dev/null; then
        shellcheck -x -P SCRIPTDIR -S warning "${f}" >/dev/null || echec "${f} : shellcheck (shellcheck -x -P SCRIPTDIR ${f})"
    fi
    /bin/bash "${f}" --aide < /dev/null > /dev/null 2>&1 || echec "${f} : --aide échoue ou demande quelque chose"
done < <(find "$@" -name '*.sh' -not -path '*/lib/*' -print0)

[ "${echecs}" = 0 ] && echo "✓ scripts de mise en place conformes" || exit 1
