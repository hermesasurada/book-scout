#!/bin/zsh
set -eu

cd /Users/yhandhs/projects/book-scout
# ~/.local/bin의 node를 먼저 쓴다. Homebrew node는 의존 라이브러리만 따로 올라가면
# 실행이 안 된다(2026-12-20 llhttp 9.5 업그레이드로 실제 발생).
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
exec npm run dev -- --hostname 100.109.86.85
