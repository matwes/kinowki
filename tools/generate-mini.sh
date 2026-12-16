#!/usr/bin/env bash
# Kinówki — uruchom w katalogu zawierającym lata, np. 2026/01/.
# Ubuntu: sudo apt install imagemagick
set -euo pipefail

usage() {
    cat <<'HELP'
Użycie: bash generate-mini.sh [opcje]

Czyta JPG, JPEG i PNG z bieżącego katalogu i jego podkatalogów.
Pomija nazwy zakończone na th, thv i .mini (bez względu na wielkość liter).
Przykład: 2026/01/Film-1.jpg -> mini/2026/01/Film-1.mini.webp
Dłuższy bok do 256 px, bez kadrowania i bez powiększania.

  --dry-run       Wypisz plan bez zapisywania obrazów
  --benchmark     Porównaj rozmiar WebP i JPEG na maks. 50 losowych skanach
                  bez zapisywania wyników w mini/
  --year RRRR     Przetwórz tylko wskazany katalog roku
  --quality N     Jakość WebP 1–100 (domyślnie 82)
  --jobs N        Liczba równoległych konwersji 1–16 (domyślnie 2)
  --overwrite     Zastąp istniejące miniatury w mini/ po udanej konwersji
  -h, --help      Pokaż pomoc

Domyślnie istniejące, niepuste miniatury są pomijane.
Błędy trafiają na stderr. Kod wyjścia 0 oznacza powodzenie.
HELP
}

fail() { printf 'Błąd: %s\n' "$*" >&2; exit 1; }

mode=generate
quality=82
jobs=2
root=.
overwrite=0
while (( $# )); do
    case "$1" in
        -h|--help) usage; exit 0 ;;
        --dry-run|--benchmark)
            [[ $mode == generate ]] || fail 'Wybierz tylko jeden tryb pracy.'
            mode=${1#--} ;;
        --year)
            [[ ${2-} =~ ^[0-9]{4}$ ]] || fail 'Podaj rok, np. --year 2026.'
            root=./$2
            [[ -d $root && ! -L $root ]] || fail "Brak katalogu $root."
            shift ;;
        --quality)
            [[ ${2-} =~ ^([1-9][0-9]?|100)$ ]] || fail 'Podaj jakość od 1 do 100.'
            quality=$2; shift ;;
        --jobs)
            [[ ${2-} =~ ^([1-9]|1[0-6])$ ]] || fail 'Podaj liczbę procesów od 1 do 16.'
            jobs=$2; shift ;;
        --overwrite) overwrite=1 ;;
        *) fail "Nieznana opcja $1. Użyj --help." ;;
    esac
    shift
done

if [[ $mode != dry-run ]]; then
    if command -v magick >/dev/null; then im=magick
    elif command -v convert >/dev/null; then im=convert
    else fail 'Zainstaluj ImageMagick poleceniem sudo apt install imagemagick.'
    fi
    "$im" -size 1x1 xc:white webp:- >/dev/null || fail 'ImageMagick nie obsługuje zapisu WebP.'
fi

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
if [[ -e mini || -L mini ]]; then
    [[ -d mini && ! -L mini ]] || fail 'mini musi być zwykłym katalogiem.'
    find ./mini -type l -print -quit > "$work/links"
    [[ ! -s $work/links ]] || fail 'Katalog mini zawiera dowiązania symboliczne.'
fi

# Najpierw zbierz całą listę, aby nie wybrać przypadkowego źródła przy kolizji.
printf 'Katalog źródłowy: %s\n' "$(realpath "$root")"
find "$root" -path ./mini -prune -o -type f \
    \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' \) -print0 > "$work/files"

declare -A sources=()
ignored=0
collisions=0
while IFS= read -r -d '' src; do
    stem=${src%.*}
    case ${stem,,} in
        *th|*thv|*.mini) ((++ignored)); continue ;;
    esac
    if [[ -n ${sources[$stem]+present} ]]; then
        printf 'Kolizja nazw dla %q i %q\n' "${sources[$stem]}" "$src" >&2
        ((++collisions))
    else
        sources[$stem]=$src
    fi
done < "$work/files"
(( collisions == 0 )) || fail 'Rozwiąż kolizje przed konwersją. Nie zapisano żadnych miniatur.'

count=0
skipped=0
exec 3> "$work/queue"
for src in "${sources[@]}"; do
    dest=mini/${src#./}
    dest=${dest%.*}.mini.webp
    if [[ $mode != benchmark && $overwrite == 0 && -f $dest && -s $dest ]]; then
        ((++skipped))
        continue
    fi
    if [[ $mode == dry-run ]]; then
        printf '%s -> %s\n' "$src" "$dest"
    fi
    printf '%s\0' "$src" >&3
    ((++count))
done
exec 3>&-
printf 'Źródła: %d | Pominięte warianty: %d | Już gotowe: %d | Do przetworzenia: %d\n' \
    "${#sources[@]}" "$ignored" "$skipped" "$count"
unset sources
(( count )) || exit 0
[[ $mode != dry-run ]] || exit 0

# Standardowe wejście chroni nazwy z nawiasami, spacjami i znakami specjalnymi.
render() {
    local src=$1 format=$2 ext=${1##*.}
    "$im" "${ext,,}:-[0]" -auto-orient -colorspace sRGB -filter Lanczos \
        -resize '256x256>' -strip -quality "$quality" "$format:-" < "$src"
}

export MAGICK_THREAD_LIMIT=1
if [[ $mode == benchmark ]]; then
    shuf -z -n 50 "$work/queue" > "$work/sample"
    n=0 webp=0 jpeg=0 errors=0
    while IFS= read -r -d '' src; do
        if render "$src" webp > "$work/test.webp" && render "$src" jpeg > "$work/test.jpg"; then
            webp=$((webp + $(stat -c %s "$work/test.webp")))
            jpeg=$((jpeg + $(stat -c %s "$work/test.jpg")))
            ((++n))
        else
            printf 'Błąd odczytu: %q\n' "$src" >&2
            ((++errors))
        fi
    done < "$work/sample"
    (( n )) || fail 'Nie udało się przetworzyć próbki.'
    printf 'Próbka: %d | Jakość: %d | Średnio WebP: %d B | Średnio JPEG: %d B | Błędy: %d\n' \
        "$n" "$quality" "$((webp/n))" "$((jpeg/n))" "$errors"
    exit "$((errors > 0))"
fi

generate() {
    local src=$1 dest dir
    dest=mini/${src#./}
    dest=${dest%.*}.mini.webp
    dir=${dest%/*}
    mkdir -p -- "$dir" || return 1
    tmp=$(mktemp -- "$dir/.mini-XXXXXXXX") || return 1
    render "$src" webp > "$tmp" && [[ -s $tmp ]] || return 1
    mv -fT -- "$tmp" "$dest" || return 1
    tmp=''
    stat -c %s -- "$dest"
}

# Każdy proces konwertuje serię plików. Plik docelowy pojawia się dopiero po zapisie.
cleanup_partial() {
    if [[ -n $tmp ]]; then
        rm -f -- "$tmp"
        tmp=''
    fi
}

worker() {
    tmp=''
    trap cleanup_partial EXIT
    for src do
        if ! generate "$src"; then
            cleanup_partial
            printf 'Błąd konwersji: %q\n' "$src" >&2
            echo ERROR
        fi
    done
}

export im quality
export -f render generate cleanup_partial worker
xargs -0 -r -P "$jobs" -n 8 bash -c 'worker "$@"' _ < "$work/queue" | awk -v total="$count" '
    $1 == "ERROR" { errors++ }
    $1 != "ERROR" { bytes += $1 }
    NR % 100 == 0 { printf "Postęp: %d/%d\n", NR, total; fflush() }
    END {
        printf "Utworzono: %d | Rozmiar: %.2f MiB | Błędy: %d\n", NR-errors, bytes/1048576, errors
        if (errors || NR != total) exit 1
    }
'
printf 'Gotowe. Do przesłania jest zawartość katalogu %s/mini/\n' "$PWD"
