#!/bin/sh
set -eu

# D1 로컬 sqlite를 날짜별로 백업한다. 독서 기록·구매 이력은 다시 만들 수 없는
# 데이터라 일일 점검(데이터 변경) 직전에 실행한다.
# - sqlite3 .backup으로 서버 구동 중에도 일관된 사본을 만든다(WAL 포함).
# - 30일이 지난 일일 백업은 지우고, 매월 1일 백업은 계속 보관한다.
# - launchd에서는 iCloud 폴더의 목록을 읽을 수 없다(find·glob이 Operation not permitted,
#   2026-12-13 실측: 경로를 아는 파일의 생성·삭제만 된다). 그래서 만든 백업 이름을
#   목록 파일($LIST)에 적어 두고, 정리는 그 이름으로 하나씩 지운다.
# - 정리가 안 돼도 백업은 성공이다. 못 지운 것은 따로 알리고 종료 코드는 0으로 둔다.

ROOT=/Users/yhandhs/projects/book-scout
STATE="$ROOT/.wrangler/state/v3/d1/miniflare-D1DatabaseObject"
ICLOUD="$HOME/Library/Mobile Documents/com~apple~CloudDocs"
DEST="${BOOKSCOUT_BACKUP_DIR:-}"
if [ -z "$DEST" ]; then
  if [ -d "$ICLOUD" ]; then DEST="$ICLOUD/book-scout-backups"; else DEST="$ROOT/backups"; fi
fi
LIST="${BOOKSCOUT_BACKUP_LIST:-$ROOT/.book-scout-backups.list}"
mkdir -p "$DEST"

db=$(find "$STATE" -maxdepth 1 -name '*.sqlite' ! -name 'metadata.sqlite' | head -1)
if [ -z "$db" ]; then
  echo "백업할 DB를 찾지 못했습니다: $STATE" >&2
  exit 1
fi

stamp=$(date +%Y%m%d-%H%M%S)
tmp="$DEST/.book-scout-$stamp.sqlite"
sqlite3 "$db" ".backup '$tmp'"
# 원본의 WAL 모드가 사본에 따라오므로 단일 파일로 되돌린 뒤 검사한다.
sqlite3 "$tmp" 'PRAGMA journal_mode=DELETE;' >/dev/null
if [ "$(sqlite3 "$tmp" 'PRAGMA integrity_check;')" != "ok" ]; then
  rm -f "$tmp"
  echo "백업 무결성 검사 실패" >&2
  exit 1
fi
rm -f "$tmp-shm" "$tmp-wal"
gzip -9 "$tmp"
mv "$tmp.gz" "$DEST/book-scout-$stamp.sqlite.gz"
echo "book-scout-$stamp.sqlite.gz" >> "$LIST"
echo "백업 완료: $DEST/book-scout-$stamp.sqlite.gz"

# 30일 지난 일일 백업 정리 (매월 1일자는 보관). 날짜는 파일 이름에서 읽는다.
cutoff=$(date -v-30d +%Y%m%d)
keep="$LIST.tmp.$$"
removed=0
failed=0
: > "$keep"
while IFS= read -r name; do
  case "$name" in
    book-scout-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9].sqlite.gz) ;;
    *) continue ;;                      # 형식이 다른 줄은 버린다(경로 조각이 rm에 가지 않게)
  esac
  day=${name#book-scout-}
  day=${day%%-*}
  if [ "$day" -ge "$cutoff" ] || [ "${day#??????}" = "01" ]; then
    echo "$name" >> "$keep"
  elif [ ! -e "$DEST/$name" ]; then
    :                                   # 이미 없는 파일은 목록에서만 뺀다
  elif rm -f "$DEST/$name" 2>/dev/null && [ ! -e "$DEST/$name" ]; then
    removed=$((removed + 1))
  else
    failed=$((failed + 1))
    echo "$name" >> "$keep"
  fi
done < "$LIST"
mv "$keep" "$LIST"

[ "$removed" -eq 0 ] || echo "오래된 백업 ${removed}개 정리"
if [ "$failed" -gt 0 ]; then
  echo "오래된 백업 ${failed}개를 지우지 못했습니다(백업은 완료) — $DEST 에서 직접 지워야 합니다" >&2
fi
