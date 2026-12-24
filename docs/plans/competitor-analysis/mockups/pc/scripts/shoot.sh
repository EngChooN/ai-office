#!/bin/zsh
# 사용: ./shoot.sh <node 스크립트와 인자...>  — 사본 앱(9334)을 한 번에 한 명만 쓰도록 잠금
cd "$(dirname "$0")"
exec /usr/bin/lockf -t 1800 /tmp/pcmock/shoot.lock /Users/joonyoung/.nvm/versions/node/v24.22.2/bin/node "$@"
