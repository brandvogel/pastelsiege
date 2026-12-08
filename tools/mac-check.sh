#!/bin/bash
# Pastel Siege Mac check: looks over your whole Mac (chip, memory, heat, battery, screen, what's running) and builds
# a Custom graphics setup for it, with a link that loads it into the game.
# Run it in Terminal:   bash mac-check.sh
# It only reads things: it changes nothing, installs nothing, needs no password, and sends nothing anywhere.
# (Written for the bash that comes with every Mac, so it runs without installing anything.)

if [ "$(uname)" != "Darwin" ]; then echo "This check is for Macs."; exit 1; fi
B=$'\e[1m'; D=$'\e[2m'; R=$'\e[0m'; G=$'\e[32m'; Y=$'\e[33m'; Rd=$'\e[31m'; C=$'\e[36m'
ok()   { printf "  ${G}✓${R} %s\n" "$1"; }
warn() { printf "  ${Y}!${R} %s\n" "$1"; WARN=$((WARN+1)); }
bad()  { printf "  ${Rd}✗${R} %s\n" "$1"; WARN=$((WARN+1)); }
info() { printf "  ${D}·${R} %s\n" "$1"; }
head_() { printf "\n${B}%s${R}\n" "$1"; }
WARN=0; DOWN=0  # DOWN: how many steps below what the chip could do (heat, battery, memory...)
OUT="$HOME/Desktop/pastel-siege-mac-check.txt"; [ -d "$HOME/Desktop" ] || OUT="$HOME/pastel-siege-mac-check.txt"

printf "${B}${C}PASTEL SIEGE · MAC CHECK${R}\n${D}About 30 seconds. Close the game first for the fairest result.${R}\n"

# ---------- the Mac ----------
head_ "Your Mac"
MODEL=$(sysctl -n hw.model 2>/dev/null)
CHIP=$(sysctl -n machdep.cpu.brand_string 2>/dev/null)
OSV=$(sw_vers -productVersion 2>/dev/null)
PCORE=$(sysctl -n hw.perflevel0.physicalcpu 2>/dev/null); ECORE=$(sysctl -n hw.perflevel1.physicalcpu 2>/dev/null)
NCPU=$(sysctl -n hw.ncpu 2>/dev/null); [ -z "$NCPU" ] && NCPU=4
MEMB=$(sysctl -n hw.memsize 2>/dev/null); MEMG=$(( ${MEMB:-0} / 1073741824 ))
DISP=$(system_profiler SPDisplaysDataType 2>/dev/null)
GPUC=$(printf "%s" "$DISP" | awk -F': ' '/Total Number of Cores/{print $2; exit}')
GPUN=$(printf "%s" "$DISP" | awk -F': ' '/Chipset Model/{print $2; exit}')
APPLE=0; case "$CHIP" in Apple*) APPLE=1;; esac
info "$MODEL · macOS $OSV"
if [ $APPLE = 1 ]; then info "$CHIP: ${PCORE:-?} performance + ${ECORE:-?} efficiency cores, ${GPUC:-?}-core graphics"
else info "$CHIP ($NCPU threads) · graphics: ${GPUN:-unknown}"; fi
info "${MEMG} GB memory"

# ---------- power and heat ----------
head_ "Power and heat"
LPM=$(pmset -g 2>/dev/null | awk '/lowpowermode/{print $2; exit}')
SRC=$(pmset -g batt 2>/dev/null | head -1)
BATT=$(pmset -g batt 2>/dev/null | grep -Eo '[0-9]+%' | head -1)
if [ "$LPM" = "1" ]; then bad "Low Power Mode is ON: every web page is held at 30 FPS. Turn it off in System Settings > Battery."; DOWN=$((DOWN+1)); LOWP=1
else ok "Low Power Mode is off"; fi
case "$SRC" in
  *"AC Power"*) ok "Plugged in${BATT:+ (battery $BATT)}";;
  *"Battery Power"*) warn "On battery${BATT:+ ($BATT)}: Macs hold back a little on battery. Plug in for the best frame rate."; ONBATT=1;;
esac
THERM=$(pmset -g therm 2>/dev/null)
if printf "%s" "$THERM" | grep -qiE 'CPU_Speed_Limit *= *([0-9]|[1-8][0-9])$|thermal warning level set to [1-9]|performance warning level set to [1-9]'; then
  bad "Your Mac is slowing itself down because it's hot. Let it cool, keep the vents clear, and don't play on a soft surface."; DOWN=$((DOWN+1))
else ok "No heat slowdown right now"; fi

# ---------- memory and disk ----------
head_ "Memory and disk"
FREEP=$(memory_pressure 2>/dev/null | awk -F': ' '/free percentage/{gsub("%","",$2); print $2}')
SWAPM=$(sysctl -n vm.swapusage 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="used") {v=$(i+2); gsub("M","",v); print int(v)}}')
if [ -n "$FREEP" ]; then
  if [ "$FREEP" -lt 15 ]; then bad "Memory is nearly full (${FREEP}% free). Close some apps or browser tabs."; DOWN=$((DOWN+1))
  elif [ "$FREEP" -lt 30 ]; then warn "Memory is getting full (${FREEP}% free)."
  else ok "Memory: ${FREEP}% free"; fi
fi
[ -n "$SWAPM" ] && [ "$SWAPM" -gt 2048 ] && warn "Your Mac has moved ${SWAPM} MB of memory to the disk (swap). Restarting the Mac clears it."
DISKF=$(df -g / 2>/dev/null | awk 'NR==2{print $4}')
if [ -n "$DISKF" ]; then if [ "$DISKF" -lt 10 ]; then warn "Only ${DISKF} GB free on your disk. Under 10 GB slows a Mac down."; else ok "Disk: ${DISKF} GB free"; fi; fi

# ---------- what's running ----------
head_ "What's using your Mac right now"
TOP=$(ps -Aceo pcpu=,rss=,comm= -r 2>/dev/null | head -6)
TOTAL=$(ps -Aceo pcpu= 2>/dev/null | awk '{s+=$1} END {printf "%d", s}')
printf "%s\n" "$TOP" | while read -r cpu rss name; do
  [ -z "$name" ] && continue; mb=$(( rss / 1024 ))
  c=${cpu%.*}; if [ "${c:-0}" -ge 50 ]; then printf "  ${Y}%5s%%${R}  %5s MB  %s\n" "$cpu" "$mb" "$name"; else printf "  ${D}%5s%%  %5s MB${R}  %s\n" "$cpu" "$mb" "$name"; fi
done
LIMIT=$(( NCPU * 100 ))
if [ "${TOTAL:-0}" -gt $(( LIMIT / 4 )) ]; then warn "Apps are using ${TOTAL}% of your processor (out of ${LIMIT}%). Quitting the top ones frees it up for the game."
else ok "Your processor is mostly free (${TOTAL}% of ${LIMIT}%)"; fi
if pgrep -qf "Google Chrome Helper \(GPU\)" 2>/dev/null; then info "Chrome is open: in Chrome, Settings > Performance > Energy Saver should be off, and Settings > System > \"Use graphics acceleration\" on."; fi

# ---------- speed test ----------
head_ "Speed test"
LOOP='i=0; while [ $i -lt 400000 ]; do i=$((i+1)); done'
tsec() { { /usr/bin/time -p bash -c "$1" >/dev/null; } 2>&1 | awk '/^real/{print $2}'; }
printf "  ${D}one core...${R}\r"; T1=$(tsec "$LOOP")
N=${PCORE:-$NCPU}; [ -z "$N" ] && N=4
ALL=""; for k in $(seq 1 "$N"); do ALL="$ALL ($LOOP) &"; done; ALL="$ALL wait"
printf "  ${D}all fast cores...${R}\r"; TN=$(tsec "$ALL")
printf "  ${D}again, warm...${R}    \r"; T2=$(tsec "$LOOP"); printf "\r\e[K"
SPEED=$(awk -v t="$T1" 'BEGIN{ if (t>0) printf "%d", 400000/t/1000; else print 0 }')  # thousands of steps a second
SCALE=$(awk -v a="$T1" -v b="$TN" -v n="$N" 'BEGIN{ if (b>0) printf "%d", a*n/b/n*100; else print 0 }')
DROP=$(awk -v a="$T1" -v b="$T2" 'BEGIN{ if (a>0) printf "%d", (b-a)/a*100; else print 0 }')
info "One core: ${SPEED}k steps a second (${T1}s)"
if [ "${SCALE:-0}" -lt 70 ]; then warn "All ${N} fast cores together only reached ${SCALE}% of their full speed: something else is busy, or the Mac is held back."
else ok "All ${N} fast cores together: ${SCALE}% of their full speed"; fi
if [ "${DROP:-0}" -gt 15 ]; then warn "It got ${DROP}% slower after a few seconds of work: it's slowing down when it warms up."; DOWN=$((DOWN+1))
else ok "Holds its speed under load"; fi

# ---------- screen ----------
head_ "Screen"
HZ=$(printf "%s" "$DISP" | grep -Eo '@ ?[0-9]+(\.[0-9]+)?Hz' | grep -Eo '[0-9]+' | sort -n | tail -1)
printf "%s" "$DISP" | grep -qi "ProMotion" && HZ=120
RES=$(printf "%s" "$DISP" | awk -F': ' '/Resolution/{print $2; exit}')
info "${RES:-unknown resolution}"
if [ "${HZ:-60}" -ge 100 ]; then ok "Refreshes up to ${HZ} Hz"; else info "Refreshes at ${HZ:-60} Hz"; fi

# ---------- recommendation ----------
# Graphics tier from the chip: 0 Potato, 1 Low, 2 Medium, 3 High, 4 Ultra
GC=${GPUC:-0}
if [ $APPLE = 1 ]; then
  GEN=$(printf "%s" "$CHIP" | grep -Eo 'M[0-9]+' | tr -d M); GEN=${GEN:-1}
  if [ "$GC" -ge 24 ]; then TIER=4; elif [ "$GC" -ge 14 ]; then TIER=3; [ "$GEN" -ge 3 ] && TIER=4; elif [ "$GC" -ge 7 ]; then TIER=3; else TIER=2; fi
  [ "$GEN" -le 2 ] && [ "$GC" -lt 14 ] && [ "$MEMG" -le 8 ] && TIER=2
else
  case "$GPUN" in *Radeon*|*AMD*|*NVIDIA*) TIER=2;; *) TIER=1;; esac
fi
[ -n "$ONBATT" ] && DOWN=$((DOWN+1))
[ -n "$LOWP" ] && DOWN=$((DOWN-1))  # Low Power Mode is a switch to flip, not a reason to lower the picture
CHIPTIER=$TIER; TIER=$(( TIER - DOWN )); [ $TIER -lt 0 ] && TIER=0
NAMES="Potato Low Medium High Ultra"; PNAME=$(echo $NAMES | cut -d' ' -f$((TIER+1)))
FPS=60; if [ "${HZ:-60}" -ge 100 ] && [ $TIER -ge 4 ]; then FPS=120; fi
# Custom graphics values, in the game's order: res post samples bloom shadow soft shadowR shadowEvery botShadow lite lod
#   relief scatter edges clouds drops think hudHz mm   (res = % of a Retina screen's pixels)
case $TIER in
  0) V='[40,0,0,0,0,0,70,2,0,0.35,32,0,0,40,0,1000,4,20,5]';;
  1) V='[45,0,0,0,1024,0,70,2,18,0.7,50,0,0,70,8,1000,3,30,3]';;
  2) V='[55,1,2,1,2048,0,70,2,28,1,70,1,0.35,110,14,2200,2,0,2]';;
  3) V='[65,1,2,1,2048,0,70,2,40,1,90,1,0.65,110,22,3800,2,0,2]';;
  4) V='[85,1,4,1,2048,0,70,2,60,1,120,1,1,110,32,5600,2,0,2]';;
esac
CODE="PSG1-$(printf "%s" "$V" | base64 | tr -d '\n=')"
LINK="https://brandvogel.com/#cq=${CODE}&fps=${FPS}"

head_ "Result"
if [ $WARN -eq 0 ]; then ok "Your Mac is in good shape for gaming."; else printf "  ${Y}%d thing(s) above are worth fixing${R} (the ! and ✗ lines).\n" "$WARN"; fi
[ $DOWN -gt 0 ] && info "Your chip could run $(echo $NAMES | cut -d' ' -f$((CHIPTIER+1))); fix the ✗ lines and run this again for that."
printf "\n  Recommended: ${B}%s${R}, aiming for ${B}%s FPS${R}\n" "$PNAME" "$FPS"
printf "\n  ${B}To load it into Pastel Siege:${R}\n"
printf "  1. Open this link in Chrome (the game asks before changing anything):\n     ${C}%s${R}\n" "$LINK"
printf "  2. Or in the game: Settings > Graphics > Custom > Load code, and paste:\n     ${C}%s${R}\n" "$CODE"
printf "  ${D}Then run the game's own test (Settings > Graphics > Test this Mac) to fine-tune it.${R}\n"

{ echo "Pastel Siege Mac check ($(date))"; echo "$MODEL · $CHIP · ${GPUC:-?}-core graphics · ${MEMG} GB · macOS $OSV"
  echo "Low Power Mode: ${LPM:-?} · $SRC · memory free ${FREEP:-?}% · disk free ${DISKF:-?} GB · screen ${HZ:-60} Hz"
  echo "Speed: one core ${SPEED}k/s, all cores ${SCALE}%, warm drop ${DROP}% · apps using ${TOTAL}% CPU"
  echo "Recommended: $PNAME at $FPS FPS"; echo "Code: $CODE"; echo "Link: $LINK"; } > "$OUT" 2>/dev/null && printf "\n  ${D}Saved to %s${R}\n" "$OUT"
a=n; if { exec 3</dev/tty; } 2>/dev/null; then printf "\n  Open the link now? [y/N] "; read -r a <&3; exec 3<&-; fi
case "$a" in y|Y) open "$LINK";; esac
