# Historical data and credits

This game contains information from [Cricsheet](https://cricsheet.org/), made available under the [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/). See [Cricsheet licensing](https://cricsheet.org/licensing/).

The bundled roster was derived from the [Indian Premier League JSON match archive](https://cricsheet.org/downloads/ipl_json.zip) containing 1,243 matches in the copy used. Each of the 155 franchise entries for 138 distinct players was matched against team player lists in match records, using the people registry ID. Appearance years are calendar years of those records. The archive can change and omissions in the source may affect coverage. Earlier Delhi, Punjab and Bangalore names are grouped with the successor names. Franchise history reflects the available match archive.

The selection is curated. Display names, country codes, batting hands and broad role and style categories are manually assigned. Available variations are simplified by style and are not claims about a player's actual repertoire. Ratings and numbers are fictional game values, not historical performance statistics or official jersey assignments. The 2022 selection uses recorded appearances, not auction lists. The fantasy rules require an eligible keeper, a captain, at least five bowling options and at least five batting options. The four-overseas cap is optional in solo fantasy play and enabled online.

To regenerate appearance metadata, place the downloaded archive at ipl.zip in the project root and run `python tools/roster.py`. Check for any unmatched records, rebuild and run the tests. The source archive is not bundled.

The graphics, procedural character models, BA mark and synthesised audio are original to this build. Franchise names identify the available squads. This is an unofficial game with no endorsement or affiliation implied. See THIRD-PARTY.txt for Three.js, Lucide, Barlow, Barlow Condensed, Noto Sans Devanagari and ws notices.

Google account support follows [Google's token verification guide](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).

## Jersey design references for 1.7

The [2026 team overview](https://timesofindia.indiatimes.com/sports/cricket/ipl/top-stories/ipl-2026-check-out-new-jerseys-of-all-10-teams/articleshow/129678367.cms) and [colour and pattern guide](https://www.ottplay.com/sports/news/ipl-2026-jersey-guide-where-to-buy-jersey-of-each-team-prices-and-new-kit-designs/9ec5e108d2242) informed the palettes and fabric motifs. All shirt panels, chest patches and initials are drawn in code. The game is an unofficial fan project.


## Playing surface in 1.13

The original generated grass and clay material in `src/wicket-square.webp` is embedded in the offline game. The reference photos informed its colours and wear. The game draws its own chalk markings, mowing patterns and fine grass shading in `src/ground.js`.

## Commentary in 1.18

The English and Hindi calls are original, generated sports commentary. The Hindi voice is fictional. No broadcast commentary samples were used. The game embeds the edited clips in its offline build.
