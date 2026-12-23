#!/bin/bash
# Hele løypa fra modell til ferdige filer. Miljø: ROM_ARB (arbeidsmappe), PY (python med bpy).
# rom_alt.sh <px lysmap> <spp> <px omgivelse> <spp omgivelse> <spp hjørnelys>. HOPP_BYGG=1 / HOPP_ENV=1 / HOPP_BAK=1 hopper over trinn.
# Levert utgave: rom_alt.sh 2048 20 2048 20 80 (36 CPU-minutter). Bare støydemping og eksport på nytt: sett alle tre HOPP_-ene (1,5 min).
set -e
B=$(cd "$(dirname "$0")" && pwd); export ROM_ARB=${ROM_ARB:-/tmp/claude-0/s/097228059219/scratchpad/rom}; PY=${PY:-$ROM_ARB/../bvenv/bin/python}
export ROM_UT=$ROM_ARB/klar; mkdir -p $ROM_UT; PX=${1:-2048}; S=${2:-32}; EW=${3:-2048}; ES=${4:-32}; VS=${5:-96}; f() { grep -vE "INFO|^$|WARNING CUEW|Read blend"; }
[ -n "$HOPP_BYGG" ] || { $PY $B/rom.py bygg | f | tail -3; $PY $B/rom.py rens | f; }
[ -n "$HOPP_ENV" ] || { $PY $B/rom.py env --w $EW --spp $ES --modus dag | f; $PY $B/rom.py env --w $((EW / 2)) --spp $((ES * 2)) --modus morkt | f; }
$PY $B/rom_lys.py | f
[ -n "$HOPP_BAK" ] || for m in dag morkt; do
  [ $m = dag ] && p=$PX || p=$((PX / 2))      # mørket er mykt og blått: halv oppløsning, doble prøver
  $PY $B/rom.py bak --spp $VS --modus $m --hva V | f; $PY $B/rom.py bak --px $p --spp $((S * PX / p)) --modus $m --hva B,A | f
done
for m in dag morkt; do $PY $B/rom.py etter --modus $m | f; done
$PY $B/rom.py eksport | f | tail -1; node $B/rom_pakk.mjs $ROM_ARB | tail -1
cp $ROM_UT/rom* $B/../../public/assets/      # alt på én gang, så appen aldri ser umake filer
echo FERDIG
