#!/usr/bin/env bash
# Ubuntu: sudo apt install imagemagick
set -euo pipefail

usage() {
    cat <<'HELP'
Użycie: bash generate-mini-one.sh [--overwrite] 'ścieżka do skanu'
Przykład: bash generate-mini-one.sh '2026/01/Film-1.jpg'

Zapisuje Film-1.mini.webp obok pliku JPG, JPEG lub PNG.
Dłuższy bok do 256 px, bez powiększania i kadrowania. Jakość WebP 82.
Dodaj --overwrite, aby zastąpić istniejącą miniaturę po udanej konwersji.
HELP
}

fail() { printf 'Błąd: %s\n' "$*" >&2; exit 1; }

overwrite=0
case ${1-} in
    -h|--help) usage; exit 0 ;;
    --overwrite) overwrite=1; shift ;;
esac
[[ $# == 1 && -n $1 ]] || { usage >&2; exit 2; }

src=$1
[[ -f $src && -r $src ]] || fail "Nie można odczytać pliku $src."
ext=${src##*.}
case ${ext,,} in
    jpg|jpeg|png) ;;
    *) fail 'Podaj skan JPG, JPEG lub PNG.' ;;
esac

base=${src%.*}
case ${base,,} in
    *[0-9]th|*[0-9]thv|*.mini) fail 'Podaj oryginalny skan zamiast miniatury.' ;;
esac
dest=$base.mini.webp
[[ ! -L $dest && ( ! -e $dest || -f $dest ) ]] || fail "Nieprawidłowy plik docelowy $dest."
if [[ -s $dest && $overwrite == 0 ]]; then
    printf 'Miniatura już istnieje: %s\n' "$dest"
    exit 0
fi

if command -v magick >/dev/null; then im=magick
elif command -v convert >/dev/null; then im=convert
else fail 'Zainstaluj ImageMagick poleceniem sudo apt install imagemagick.'
fi

# Zastąp poprzednią miniaturę dopiero po zapisaniu całego obrazu.
tmp=$(mktemp -- "$(dirname -- "$dest")/.mini-XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
"$im" "${ext,,}:-[0]" -auto-orient -colorspace sRGB -filter Lanczos \
    -resize '256x256>' -strip -quality 82 webp:- < "$src" > "$tmp" \
    || fail 'Nie udało się utworzyć miniatury.'
[[ -s $tmp ]] || fail 'ImageMagick zwrócił pusty plik.'
mv -fT -- "$tmp" "$dest"
printf 'Zapisano: %s\n' "$(realpath -- "$dest")"
