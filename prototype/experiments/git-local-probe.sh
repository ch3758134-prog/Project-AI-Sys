#!/usr/bin/env bash
# 隔离机制验证，仅操作新建临时目录和本地 bare 仓库。
set -eu
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
git --version
git init -q --bare --initial-branch=main "$T/remote.git"
git clone -q "$T/remote.git" "$T/author"
cd "$T/author"
git config user.name Probe
git config user.email probe@example.invalid
printf 'v1\n' > app.txt
git add app.txt
git commit -qm v1
git push -q origin main
git clone -q "$T/remote.git" "$T/user"
cd "$T/user"
printf 'local unstaged\n' >> app.txt
printf 'local staged\n' > notes.txt
git add notes.txt
printf 'other untracked\n' > scratch.txt
OLD=$(git rev-parse HEAD)
S=$(GIT_OPTIONAL_LOCKS=0 git status --porcelain=v1)
H=$(sha256sum app.txt notes.txt scratch.txt .git/index)
cd "$T/author"
printf 'v2\n' > app.txt
git commit -qam v2
NEW=$(git rev-parse HEAD)
git push -q
cd "$T/user"
REMOTE=$(git ls-remote origin refs/heads/main | cut -f1)
[ "$REMOTE" = "$NEW" ]
[ "$(git rev-parse HEAD)" = "$OLD" ]
[ "$(git rev-parse origin/main)" = "$OLD" ]
echo 'PASS remote query without fetch'
git fetch -q --no-tags origin main
[ "$(git rev-parse origin/main)" = "$NEW" ]
[ "$(git rev-parse HEAD)" = "$OLD" ]
echo "PASS fetch preserves HEAD; graph: $(git rev-list --left-right --count HEAD...origin/main)"
git worktree add -q --detach "$T/test" "$NEW"
[ "$(git -C "$T/test" rev-parse HEAD)" = "$NEW" ]
[ "$(cat "$T/test/app.txt")" = v2 ]
[ "$S" = "$(GIT_OPTIONAL_LOCKS=0 git status --porcelain=v1)" ]
[ "$H" = "$(sha256sum app.txt notes.txt scratch.txt .git/index)" ]
echo 'PASS exact commit and original files/index unchanged'
python -c 'import pathlib,sys,hashlib; p=pathlib.Path(sys.argv[1]); assert p.read_text().strip()=="v2"; print("PASS deterministic test; sha256="+hashlib.sha256(p.read_bytes()).hexdigest())' "$T/test/app.txt"
echo 'Mechanism probe only: no product build or hardware test.'

