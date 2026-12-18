#!/bin/sh
# Installs Lore on macOS or Linux, and updates it: a clone of the repository at its latest release, Lore Desktop
# built on this machine, and the `lore` command, npm's package @leonardfreitas/lore packed from that same release and
# installed globally, so a machine has one `lore`. Download this file from the repository's page and
# run it once; afterwards Lore Desktop's "Update Lore" and `lore self-update` run the copy inside the clone.
#
#   sh install.sh               installs, or brings an install up to the latest release
#   sh install.sh --update      the same, on the clone this copy of the script lives in
#
# Lore Desktop runs the update in two steps, since it cannot replace itself while it runs:
#   --keep-app                  builds everything, and leaves the app where it was built
#   --install-app --wait <pid>  once that process is gone, puts the built app in place and opens it
#
# For a test: --source <url or path> clones from there instead of GitHub, --ref <ref> installs that ref instead of
# the latest tag, and --skip-desktop leaves the app out. LORE_HOME and LORE_APPS (macOS) move the clone and the app,
# and npm's own prefix moves the command. --resume <commit> is this script handing over to the copy of itself in the release it
# just checked out.
set -eu

# Over HTTPS, from the public repository: no account is needed.
REPOSITORY='https://github.com/leonardfreitas/lore.git'
NODE_FLOOR='22.23.4'
HOME_DIR="${LORE_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/lore}"
# Where installers before 1.5.0 wrote a launcher of their own, which npm's command replaces.
OLD_BIN_DIR="${LORE_BIN:-$HOME/.local/bin}"
DESKTOP_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/lore-desktop"
# `lore learn` keeps what it read here; an update carries it over instead of calling the clone changed.
RECORD='learned.json'

source_url="$REPOSITORY"
ref=''
resume=''
keep_app=false
install_app=false
skip_desktop=false
wait_pid=''
done_word='installed'

while [ $# -gt 0 ]; do
  case "$1" in
    --update) HOME_DIR=$(cd "$(dirname "$0")" && pwd); done_word='updated' ;;
    --keep-app) keep_app=true ;;
    --install-app) install_app=true ;;
    --skip-desktop) skip_desktop=true ;;
    --wait) wait_pid="$2"; shift ;;
    --source) source_url="$2"; shift ;;
    --ref) ref="$2"; shift ;;
    --resume) resume="$2"; shift ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

# Run from an editor's terminal, the script may inherit ELECTRON_RUN_AS_NODE from the editor, which would make Lore
# Desktop start as plain Node and quit at once.
unset ELECTRON_RUN_AS_NODE

say() { printf '%s\n' "$*"; }
fail() { printf 'Lore was not %s: %s\n' "$done_word" "$*" >&2; exit 1; }

# The Lore Desktop that `pnpm package` built in the clone, for this machine's platform and arch.
built_app() {
  for folder in "$HOME_DIR"/desktop/out/'Lore Desktop'-*; do
    [ -d "$folder" ] && printf '%s\n' "$folder" && return 0
  done
  return 1
}

# Where Lore Desktop goes: copied beside the old one first, so a failed copy leaves the old one in place.
place_app() {
  folder=$(built_app) || fail "Lore Desktop was not built: run the installer again."

  if [ "$(uname -s)" = 'Darwin' ]; then
    apps_dir="${LORE_APPS:-/Applications}"
    [ -w "$apps_dir" ] || { apps_dir="$HOME/Applications"; mkdir -p "$apps_dir"; }
    rm -rf "$apps_dir/.Lore Desktop.app.new"
    ditto "$folder/Lore Desktop.app" "$apps_dir/.Lore Desktop.app.new"
    rm -rf "$apps_dir/Lore Desktop.app"
    mv "$apps_dir/.Lore Desktop.app.new" "$apps_dir/Lore Desktop.app"
    app="$apps_dir/Lore Desktop.app"
    say "Lore Desktop is in $apps_dir."
  else
    rm -rf "$DESKTOP_DIR.new"
    mkdir -p "$(dirname "$DESKTOP_DIR")"
    cp -R "$folder" "$DESKTOP_DIR.new"
    rm -rf "$DESKTOP_DIR"
    mv "$DESKTOP_DIR.new" "$DESKTOP_DIR"
    mkdir -p "$HOME/.local/share/applications"
    # Chromium's sandbox needs its helper owned by root with the setuid bit, which only a system package can set; the
    # app shows its own local pages only, so it runs without it rather than not at all.
    cat > "$HOME/.local/share/applications/lore-desktop.desktop" <<ENTRY
[Desktop Entry]
Type=Application
Name=Lore Desktop
Exec="$DESKTOP_DIR/lore-desktop" --no-sandbox
Icon=$DESKTOP_DIR/resources/icon.png
Categories=Development;
Terminal=false
ENTRY
    app="$DESKTOP_DIR/lore-desktop"
    say "Lore Desktop is in your applications."
  fi
}

open_app() {
  if [ "$(uname -s)" = 'Darwin' ]; then
    open "$app"
  else
    nohup "$app" --no-sandbox >/dev/null 2>&1 &
  fi
}

# The second step of Lore Desktop's update: the app that asked has quit, so its files can be replaced.
if [ "$install_app" = true ]; then
  if [ -n "$wait_pid" ]; then
    while kill -0 "$wait_pid" 2>/dev/null; do sleep 0.5; done
  fi
  place_app
  open_app
  exit 0
fi

# What Lore needs before anything is downloaded, each said with how to get it.
command -v git >/dev/null 2>&1 || fail 'Git is missing. Install it, then run this again.'
command -v node >/dev/null 2>&1 || fail "Node $NODE_FLOOR or later is missing: https://nodejs.org"
command -v npm >/dev/null 2>&1 || fail 'npm is missing; it comes with Node: https://nodejs.org'

# Whether version $1 is at least version $2, both as major.minor.patch.
at_least() {
  node -e "
    const [a, b] = ['$1', '$2'].map((v) => v.split('.').map(Number))
    process.exit((a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) >= 0 ? 0 : 1)
  "
}

at_least "$(node -p 'process.versions.node')" "$NODE_FLOOR" ||
  fail "Lore needs Node $NODE_FLOOR or later; this one is $(node --version)."

# The command is npm's global package, so npm must be able to write where it keeps them. A Node from a system package
# keeps them in a folder of root's, which no installer should run sudo for.
npm_prefix=$(npm prefix --global)
# npm makes the folder when it is missing, so what counts is the nearest one that is there.
npm_target="$npm_prefix/lib/node_modules"
while [ ! -e "$npm_target" ]; do npm_target=$(dirname "$npm_target"); done
[ -w "$npm_target" ] ||
  fail "npm installs commands into $npm_prefix, which this user cannot write. Point it at a folder of your own, with \`npm config set prefix ~/.local\`, then run this again."

# pnpm through corepack, at the version the repository names, put on the PATH for this run only, since the
# repository's own scripts call pnpm too; a pnpm on the PATH where Node no longer ships corepack.
if command -v corepack >/dev/null 2>&1; then
  shims=$(mktemp -d)
  corepack enable --install-directory "$shims" pnpm
  PATH="$shims:$PATH"
  COREPACK_ENABLE_DOWNLOAD_PROMPT=0
  export PATH COREPACK_ENABLE_DOWNLOAD_PROMPT
elif ! command -v pnpm >/dev/null 2>&1; then
  fail 'pnpm is missing, and this Node has no corepack to bring it: npm install --global corepack'
fi

if [ "$skip_desktop" = false ]; then
  if [ "$(uname -s)" = 'Darwin' ]; then
    xcode-select -p >/dev/null 2>&1 ||
      fail 'Lore Desktop is built here and needs the Xcode Command Line Tools: xcode-select --install'
  else
    { command -v make && command -v g++ && command -v python3; } >/dev/null 2>&1 ||
      fail 'Lore Desktop is built here and needs make, g++ and python3: sudo apt install build-essential python3'
  fi
fi

if [ -n "$resume" ]; then
  # Handed over by the installer of the release this one replaces, which already checked this release out.
  previous="$resume"
  target=$(git -C "$HOME_DIR" rev-parse HEAD)
else
  # The clone: made the first time, and an installed one is always detached at a release. A clone on a branch is
  # someone's working copy, which only git updates.
  existing=false
  if [ -d "$HOME_DIR/.git" ]; then
    existing=true
    if git -C "$HOME_DIR" symbolic-ref -q HEAD >/dev/null; then
      fail "$HOME_DIR is on a branch, so it is a working copy, not an install: update it with git."
    fi
    [ -z "$(git -C "$HOME_DIR" status --porcelain -- . ":(exclude)$RECORD")" ] ||
      fail "$HOME_DIR has changes of its own: an install is never edited. Undo them, then run this again."
    say "Fetching Lore's releases into $HOME_DIR..."
    git -C "$HOME_DIR" fetch --quiet --tags --force origin ||
      fail 'GitHub could not be reached for the fetch. Check that this machine reaches github.com.'
  else
    say "Cloning Lore into $HOME_DIR..."
    mkdir -p "$(dirname "$HOME_DIR")"
    git clone --quiet "$source_url" "$HOME_DIR" ||
      fail 'GitHub could not be reached for the clone. Check that this machine reaches github.com.'
  fi

  previous=$(git -C "$HOME_DIR" rev-parse HEAD)

  if [ -z "$ref" ]; then
    # Releases only, as Lore Desktop reads them: a tag such as v1.4.0-rc.1 is not one.
    ref=$(git -C "$HOME_DIR" tag --list 'v*' --sort=-version:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -n 1) ||
      true
    [ -n "$ref" ] || fail 'The repository has no release yet.'

    # Never back to an older release: an install made from a later ref keeps it until a later release is out.
    if [ "$existing" = true ] &&
      at_least "$(node -p "require('$HOME_DIR/package.json').version")" "${ref#v}"; then
      ref="$previous"
    fi
  fi

  target=$(git -C "$HOME_DIR" rev-parse --verify --quiet "$ref^{commit}") || fail "$ref is not a commit of the repository."

  # What `lore learn` recorded rides over the checkout.
  kept=''
  if [ -f "$HOME_DIR/$RECORD" ]; then
    kept=$(mktemp)
    cp "$HOME_DIR/$RECORD" "$kept"
    git -C "$HOME_DIR" checkout --quiet -- "$RECORD" 2>/dev/null || true
  fi

  git -C "$HOME_DIR" checkout --quiet --detach "$target" || fail 'The release could not be checked out.'
  if [ -n "$kept" ]; then
    mv "$kept" "$HOME_DIR/$RECORD"
  fi

  # The release's own installer finishes the work, so a fix in it reaches this install now, not one release later.
  if [ -f "$HOME_DIR/install.sh" ]; then
    set -- --update --resume "$previous"
    [ "$keep_app" = true ] && set -- "$@" --keep-app
    [ "$skip_desktop" = true ] && set -- "$@" --skip-desktop
    exec sh "$HOME_DIR/install.sh" "$@"
  fi
fi

# A failure from here on puts the clone back where it was, so `lore` keeps working. Ctrl-C included: a shell killed
# by a signal would skip the EXIT trap.
restore() {
  status=$?
  if [ "$status" -ne 0 ] && [ "$previous" != "$target" ]; then
    printf 'Something failed; Lore stays as it was.\n' >&2
    git -C "$HOME_DIR" checkout --quiet --detach "$previous" 2>/dev/null &&
      (cd "$HOME_DIR" && pnpm install --frozen-lockfile >/dev/null 2>&1) || true
  fi
  exit "$status"
}
trap restore EXIT
trap 'exit 130' INT TERM HUP

version=$(node -p "require('$HOME_DIR/package.json').version")

if [ "$previous" = "$target" ]; then
  say "Lore $version is installed; bringing its dependencies and the app up to date."
else
  say "Installing Lore $version..."
fi

(cd "$HOME_DIR" && pnpm install --frozen-lockfile)

if [ "$skip_desktop" = false ]; then
  say 'Building Lore Desktop on this machine; this takes a few minutes...'
  rm -rf "$HOME_DIR/desktop/out"
  (cd "$HOME_DIR" && pnpm --filter desktop package)

  if [ "$keep_app" = false ]; then
    place_app
  fi
fi

# The command, last, so a failure before it leaves the one installed: npm's package, packed from this release.
say 'Installing the lore command through npm...'
tarball=$(cd "$HOME_DIR" && node cli/scripts/package.mjs)
npm install --global --no-audit --no-fund "$tarball"

# The launcher an earlier installer wrote, which would stand in front of npm's command.
if grep -qs "Written by Lore's installer" "$OLD_BIN_DIR/lore"; then
  rm -f "$OLD_BIN_DIR/lore"
fi

case ":$PATH:" in
  *":$npm_prefix/bin:"*) ;;
  *) say "npm put \`lore\` in $npm_prefix/bin, which is not on your PATH: add it there for \`lore\` to be found." ;;
esac

trap - EXIT INT TERM HUP
say "Lore $version is installed. Run \`lore --help\`, or open Lore Desktop."
