#!/bin/bash
#
# Creates the repository's GitHub Actions event policy, which lets its workflows run on the events they use. Since
# 2 December 2026, GitHub blocks `pull_request_target` on a public repository that has no such policy: the CLA
# workflow (.github/workflows/cla.yml) then fails before starting, and the `CLA` status that `main` requires never
# comes (docs/development.md, « Continuous integration »). It changes no existing policy and deletes nothing.
#
#   1. the policy: one rule, `restrict_action_events`, listing the events of .github/workflows/ ;
#   2. report, read only: the repository's policies and their events, against those the workflows use.
#
# Usage: scripts/allow-actions-events.sh [--repo <owner/name>] [--name <policy>] [--noconfirm] [--dry-run] [--report] [--aide]
#
# A banner says what the script acts on before any write, then the write is announced and confirmed; a policy already
# there under the same name is left as it is, and the script reruns without effect. It uses the account gh is signed in
# with, which must administer the repository: no credential is typed, shown or passed on the command line.
#
# Prerequisites: gh, signed in (gh auth status), jq.

set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=lib/ecritures-confirmees.sh
. "${ICI}/lib/ecritures-confirmees.sh"

# --- Parameters: an environment variable, else the default; an option wins ---------------------------------------

parametre REPO "ssk-it/skanon-web"
parametre NAME "Workflow events"
# An allow-list: an event left out would stop the workflows it triggers. Keep it on the `on:` keys of .github/workflows/.
parametre EVENTS "pull_request pull_request_target issue_comment push workflow_dispatch"
REPORT_ONLY=0

aide() {
    sed -n '3,11p' "$0" | sed 's/^# \{0,1\}//'
    echo
    echo "  --repo <owner/name>     the repository (REPO=, default ${REPO})"
    echo "  --name <policy>         the policy's name (NAME=, default ${NAME})"
    echo "  --events \"<e1 e2…>\"     the allowed events (EVENTS=, default ${EVENTS})"
    echo "  --report                the report only, read only"
    aide_commune
}
while [ $# -gt 0 ]; do
    case "$1" in
        --repo)    fixer REPO "${2:?--repo needs owner/name}"; shift 2 ;;
        --name)    fixer NAME "${2:?--name needs a name}"; shift 2 ;;
        --events)  fixer EVENTS "${2:?--events needs a list}"; shift 2 ;;
        --report)  REPORT_ONLY=1; shift ;;
        --aide|-h) aide; exit 0 ;;
        *)         option_commune "$1" || ko "unknown option: $1 (--aide)"; shift ;;
    esac
done

for tool in gh jq; do
    command -v "${tool}" >/dev/null || ko "${tool} not found"
done

# The events as a JSON array, from the space-separated list.
events_json() {
    # shellcheck disable=SC2086 # the list is split on purpose
    printf '%s\n' ${EVENTS} | jq -R . | jq -sc .
}

# The events the workflows of this checkout use: the keys under `on:`, when the script runs from the repository.
workflow_events() {
    local dir="${ICI}/../.github/workflows"
    [ -d "${dir}" ] || return 0
    for f in "${dir}"/*.yml; do
        sed -n '/^on:/,/^[^[:space:]#]/p' "${f}" | sed -n 's/^  \([a-z_]*\):.*/\1/p'
    done | sort -u
}

# --- Steps ----------------------------------------------------------------------------------------------------------

policies() {
    gh api "repos/${REPO}/actions/policies" || ko "policies of ${REPO} unreadable (does the account administer it?)"
}

# The policies with their rules: the list leaves `rules` out (null), each policy is read again by its id.
policies_in_full() {
    local id
    policies | jq -r '.policies[].id' | while read -r id; do
        gh api "repos/${REPO}/actions/policies/${id}" || ko "policy ${id} of ${REPO} unreadable"
    done | jq -s '{total_count: length, policies: .}'
}

create_policy() {
    etape "1. Event policy"
    local existing
    existing="$(policies | jq -c --arg n "${NAME}" '.policies[] | select(.name == $n)')"
    if [ -n "${existing}" ]; then
        ok "« ${NAME} » already exists: left as it is"
        return 0
    fi
    local missing
    missing="$(comm -23 <(workflow_events) <(events_json | jq -r '.[]' | sort -u))"
    [ -z "${missing}" ] || ko "events used by the workflows but not allowed: $(echo "${missing}" | tr '\n' ' ')(--events)"
    if confirmer_ecriture "create the policy « ${NAME} » on ${REPO}, active, for all workflows, allowing: ${EVENTS}"; then
        jq -n --arg n "${NAME}" --argjson e "$(events_json)" \
            '{name: $n, enforcement: "active", rules: [{type: "restrict_action_events", parameters: {allowed_events: $e}}]}' |
            gh api -X POST "repos/${REPO}/actions/policies" --input - >/dev/null ||
            ko "creation refused"
        ok "« ${NAME} » created"
    fi
}

report() {
    etape "2. Report, read only"
    local all
    all="$(policies_in_full)"
    if [ "$(jq '.total_count' <<< "${all}")" = 0 ]; then
        dit "no Actions policy on ${REPO}: GitHub's default applies, and blocks pull_request_target"
        return 0
    fi
    jq -r '.policies[] | "  · \(.name) — \(.enforcement) — \([.rules[]? | select(.type == "restrict_action_events") | .parameters.allowed_events[]] | join(" "))"' <<< "${all}"
    local allowed missing
    allowed="$(jq -r '[.policies[] | select(.enforcement == "active") | .rules[]? | select(.type == "restrict_action_events") | .parameters.allowed_events[]] | unique | .[]' <<< "${all}")"
    missing="$(comm -23 <(workflow_events) <(printf '%s\n' "${allowed}" | sort -u))"
    if [ -n "${missing}" ]; then
        dit "used by the workflows, not allowed by an active policy: $(echo "${missing}" | tr '\n' ' ')"
    else
        ok "every event the workflows use is allowed"
    fi
}

# --- Run --------------------------------------------------------------------------------------------------------------

cible "GitHub account" "$(gh api user --jq .login 2>/dev/null || echo '?')"
cible "Repository" "${REPO}"
ecrit "the Actions policy « ${NAME} » of ${REPO}, allowing: ${EVENTS}"

if [ "${REPORT_ONLY}" = 1 ]; then
    option_commune --dry-run
    bandeau "Report of the Actions event policy, read only"
else
    bandeau "Actions event policy of ${REPO}"
fi

[ "${REPORT_ONLY}" = 1 ] || create_policy
report
echo
echo "Done."
