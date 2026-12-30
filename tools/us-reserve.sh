#!/bin/sh
# Rebuild the small first-paint sheet after updating a US hull. Cell order and
# unscaled dimensions are shared with reserveSizes in js/stages.js.
set -eu
cd "$(dirname "$0")/../art"
montage usa_units.webp usa_stryker.webp usa_bradley.webp usa_burke.webp usa_deck.webp usa_hornet.webp usa_cargo.webp \
  usa_f117.webp usa_valkyrie.webp usa_raptor.webp usa_f47_escort.webp naval-flights.webp battery.webp ford_gun.webp \
  usa_apache.webp usa_abrams.webp usa_sub.webp usa_ford.webp usa_raider.webp usa_fury.webp usa_f47.webp usa_af1.webp \
  'world/naval.webp[114x347+864+13]' 'world/naval.webp[108x338+363+370]' 'world/naval.webp[118x357+85+1077]' \
  usa_towers.webp usa_blue_angel.webp usa_mounts.webp usa_blackbird.webp usa_nighthawk.webp \
  usa_hatch.webp usa_liveries.webp usa_motion.webp usa_course.webp usa_orbitals.webp usa_x37b.webp -tile 7x6 -geometry '128x128!+0+0' -background none -quality 84 usa_reserve.webp
