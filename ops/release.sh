#!/usr/bin/env bash
# Run from a trusted main checkout. Never execute a PR's deployment scripts.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
action=${1:-help}
port=${OW_PORT:-18787}
root=${OW_HOME:-"$HOME/.ourworld"}
name=ourworld-live
sites=https://ourworld.play.ningyi.homes,https://dev.play.ningyi.homes
extra=()
die(){ echo "$*" >&2; exit 1; }
exists(){ docker container inspect "$1" >/dev/null 2>&1; }
check(){
  for i in {1..20}; do
    if curl --max-time 2 -fsS "http://127.0.0.1:$port/health" 2>/dev/null | grep -q '"ok":true'; then return 0; fi
    sleep 1
  done
  return 1
}
if [[ "$action" == help ]]; then
  echo 'bash ops/release.sh deploy | rollback | invite [N] | admin | preview PR SHA PORT | remove-preview PR'
  exit
fi
mkdir -p "$root"
exec 9>"$root/release.lock"
flock -n 9 || die "Another release is in progress"
docker info >/dev/null
case "$action" in
  admin) exec docker exec "$name" node server/invite.js 1 --admin ;;
  invite) exec docker exec "$name" node server/invite.js "${2:-1}" ;;
  remove-preview)
    [[ ${2:-} =~ ^[1-9][0-9]{0,8}$ ]] || die 'Invalid PR'
    name="ourworld-pr-$2"
    docker rm -f "$name"
    echo "Stopped. Retained preview volume for manual cleanup."
    exit ;;
  rollback)
    exists "$name-previous" || die 'No previous release'
    exists "$name" || die 'Missing live container'
    docker stop -t 20 "$name" >/dev/null
    docker rename "$name" "$name-swap"
    docker rename "$name-previous" "$name"
    docker rename "$name-swap" "$name-previous"
    if docker start "$name" && check; then echo 'Restored previous image and saved world'; exit; fi
    docker stop "$name" || true
    docker rename "$name" "$name-swap"
    docker rename "$name-previous" "$name"
    docker rename "$name-swap" "$name-previous"
    docker start "$name"
    die 'Rollback failed, restarted prior service' ;;
  deploy)
    sha=$(git rev-parse HEAD)
    [[ $(git branch --show-current) == main ]] || die 'Deploy only from main'
    [[ -z $(git status --porcelain) ]] || die 'Use a clean main checkout'
    if [[ -f "$root/game.env" ]]; then
      if grep -Eqv '^(#.*|ISSUES_TOKEN=[A-Za-z0-9_]+|MAX_PLAYERS=[0-9]+|WORLD_SEED=[0-9]+|)$' "$root/game.env"; then die 'Unexpected game.env entry'; fi
      extra+=(--env-file "$root/game.env")
    fi ;;
  preview)
    [[ ${2:-} =~ ^[1-9][0-9]{0,8}$ && ${3:-} =~ ^[0-9a-f]{40}$ ]] || die 'Supply PR number and reviewed full SHA'
    name=ourworld-pr-$2
    port=${4:?choose unused port}
    sites="https://pr-$2.play.ningyi.homes"
    git fetch --no-tags origin "refs/pull/$2/head"
    sha=$(git rev-parse FETCH_HEAD)
    [[ "$sha" == "$3" ]] || die 'PR changed since review'
    exists "$name" && die 'Remove the old preview before replacing it'
    if exists ourworld-live; then
      seed=$(docker exec ourworld-live node --input-type=module -e 'import {storage} from "./server/store.js"; console.log(storage().world.seed)')
      [[ "$seed" =~ ^[0-9]+$ ]] || die 'Invalid seed'
      extra+=(-e "WORLD_SEED=$seed")
    fi ;;
  *) die 'Unknown action' ;;
esac
[[ "$port" =~ ^[1-9][0-9]{3,4}$ && "$port" -ge 1024 && "$port" -le 65535 ]] || die 'Use a free port in 1024-65535'
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git archive "$sha" -- public shared server package.json package-lock.json | tar -x -C "$work"
cp Dockerfile "$work/"
chmod -R u=rwX,go=rX "$work"/{server,public,shared,package.json,package-lock.json}
image="ourworld:$sha"
docker build --tag "$image" "$work"
vol="$name-$(date +%s)-${sha:0:8}"
docker volume create "$vol" >/dev/null
# Seed a new volume with the trusted runtime's UID, then preserve the old one intact.
docker run --rm --network none -v "$vol:/state" "$image" node -e 'require("node:fs").accessSync("/state",2)'
old=false
if exists "$name"; then
  [[ "$(docker inspect -f '{{index .Config.Labels "ourworld.service"}}' "$name")" == "$name" ]] || die 'Refusing to replace unrelated container'
  if exists "$name-previous"; then
    docker rm "$name-previous" >/dev/null
  fi
  docker stop -t 20 "$name" >/dev/null
  docker rename "$name" "$name-previous"
  old=true
fi
recover(){
  if [[ $(docker inspect -f '{{index .Config.Labels "ourworld.release"}}' "$name" 2>/dev/null || true) == "$vol" ]]; then docker logs --tail 18 "$name" >&2 || true; docker rm -f "$name" || true; fi
  if $old; then docker rename "$name-previous" "$name"; docker start "$name"; fi
  die "New release failed. Old data preserved."
}
if $old; then
  oldvol=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/state"}}{{.Name}}{{end}}{{end}}' "$name-previous") || recover
  [[ "$oldvol" == ourworld-live-* ]] || recover
  docker run --rm --network none -v "$oldvol:/old:ro" -v "$vol:/state" "$image" sh -ec 'cp -R /old/. /state/' || recover
fi
docker run -d --restart unless-stopped --name "$name" --label "ourworld.service=$name" --label "ourworld.release=$vol" \
  --cap-drop ALL --security-opt no-new-privileges --read-only --pids-limit 120 --memory 768m --cpus 1.5 \
  --log-opt max-size=10m --log-opt max-file=3 -p "127.0.0.1:$port:8787" \
  -e "ORIGINS=$sites" -e TRUST_PROXY=1 -e "RELEASE=${sha:0:12}" "${extra[@]}" -v "$vol:/state" "$image" || recover
check || recover
echo "$name healthy on 127.0.0.1:$port (release $sha)"
if [[ $action == preview ]]; then
  printf 'pr-%s.play.ningyi.homes {\n    reverse_proxy 127.0.0.1:%s {\n        header_up X-Real-IP {remote_host}\n    }\n}\n' "$2" "$port"
  echo "Private preview invitations: docker exec $name node server/invite.js 6"
fi
