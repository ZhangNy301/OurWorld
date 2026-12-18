#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]] || exit 1
release(){ bash ops/release.sh "$@"; }
seed(){ docker exec "$1" node --input-type=module -e 'import {storage} from "./server/store.js"; console.log(storage().world.seed)' ; }
invites(){ docker exec "$1" node --input-type=module -e 'import {storage} from "./server/store.js"; console.log(storage().one("select count(*) n from invites").n)' ; }
release deploy
release admin >/dev/null
release invite 5 >/dev/null
before=$(seed ourworld-live)
[[ $(invites ourworld-live) == 6 ]]
release deploy
[[ "$before" == "$(seed ourworld-live)" && $(invites ourworld-live) == 6 ]]
release invite >/dev/null
[[ $(invites ourworld-live) == 7 ]]
release rollback
[[ "$before" == "$(seed ourworld-live)" && $(invites ourworld-live) == 6 ]]
# Local stand-in for a reviewed PR ref. No credentials or external pushes.
git init --bare "$RUNNER_TEMP/mock.git"
git remote set-url origin "$RUNNER_TEMP/mock.git"
git push origin HEAD:refs/pull/88/head
release preview 88 "$(git rev-parse HEAD)" 18888
[[ $(seed ourworld-pr-88) == "$before" && $(invites ourworld-pr-88) == 0 ]]
release remove-preview 88
curl -fsS http://127.0.0.1:18787/health
