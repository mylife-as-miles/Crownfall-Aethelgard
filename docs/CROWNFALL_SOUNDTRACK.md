# Crownfall soundtrack

The creator supplied six MP3s for a shuffled menu soundtrack. The canonical files
are in `main game/public/audio/soundtrack/`; `scripts/sync-menu-assets.mjs` copies
them to the Quest app. The shared manifest is `shared/menu/soundtrack.ts`.

| Display title | File |
| --- | --- |
| Sanguis et Terra | `sanguis-et-terra.mp3` |
| Le Roi Muet | `le-roi-muet.mp3` |
| La Felure Demure | `la-felure-demure.mp3` |
| Krom Shahid | `krom-shahid.mp3` |
| Cyning Slieht | `cyning-slieht.mp3` |
| Slay the Iron Slave | `slay-the-iron-slave.mp3` |

## Songs of the Interregnum

Twenty songs follow the six, four in each of the five languages of the *Ash & Aether Linguistic Atlas*
(`Crownfall_VR_The_Ash_and_Aether_Linguistic_Atlas.pdf`). Every lyric is sung in the language itself: each word is
from the atlas lexicon or built with its grammar, and each song tells an event from the chronicles
(`docs/chronicles/encyclopedia-drafts/`). The lyrics, line-by-line translations, chorus glosses, style prompts and
sources are in [`SONGS_OF_THE_INTERREGNUM.md`](SONGS_OF_THE_INTERREGNUM.md).

The songs were made with Google's Lyria 3.5 (`lyria-3.5`, Gemini API) at the creator's request on 21 November 2026.
The MP3s are Lyria's own bytes, stream-copied with title, artist and album tags; they carry Google's SynthID
watermark. Now Playing credits each one as "<language> · Songs of the Interregnum".

| Display title | Language | Era | File |
| --- | --- | --- | --- |
| El Tolea se el Carilel Sonne (The Hour the Bell Rings) | High Korvenic | Before the Crownfall (402-398 BF) | `korvenic-the-hour-the-bell-rings.mp3` |
| Va-drinch-t! (Strike!) | High Korvenic | Year 0 (the First Ringing, Year 0-1) | `korvenic-strike.mp3` |
| Cloch' Vreuche Pas (The Bell Does Not Stop) | High Korvenic | Interregnum (Year 27) | `korvenic-the-bell-does-not-stop.mp3` |
| Ix Carilix (The Fractured Bell) | High Korvenic | Year 33 (recalling the Cracked Hour of Year 31) | `korvenic-the-fractured-bell.mp3` |
| Al-Taral di al-Masrajin (The Night of Lamps) | Kharzani | Before the Crownfall (454 BF, War of the Three Admirals) | `kharzani-the-night-of-lamps.mp3` |
| Ihriq al-Arbayam (Light the Engine) | Kharzani | Year 0 (the fortieth day after the Six Seconds) | `kharzani-light-the-engine.mp3` |
| Masraj di al-Milh (The Salt Lantern) | Kharzani | The Interregnum (Year 26, the Fifth-Second Heresy) | `kharzani-the-salt-lantern.mp3` |
| Iqwiq, Qalaj (Sleep, Child) | Kharzani | Year 33 (the Lean Burn) | `kharzani-sleep-child.mp3` |
| Rivergarthes Geot (Rivergarth's Lament) | Old Aethel | 303 BF (before the Crownfall: the Kin-Strife) | `old-aethel-rivergarths-lament.mp3` |
| Eahta Blod-Sealar (Eight Blood-Seals) | Old Aethel | Year 0-1 (the Heofon-Fall and the Blooding) | `old-aethel-eight-blood-seals.mp3` |
| Ellefen at Cold Harrow (Eleven at Cold Harrow) | Old Aethel | Year 22 (the Interregnum, under the Concord) | `old-aethel-eleven-at-cold-harrow.mp3` |
| Blaca, Ealdholtes Cild (Sleep, Child of Ealdholt) | Old Aethel | Year 33 | `old-aethel-sleep-child-of-ealdholt.mp3` |
| Na Aelyr (Do Not Wake) | High Drakonic | Before the Crownfall (the long sleep, c. 480 BF to Year 0) | `drakonic-do-not-wake.mp3` |
| Vael Aryth (The Sky Falls) | High Drakonic | Year 0 (the Heofon-Fall, and the Wing-Years, Years 0-3) | `drakonic-the-sky-falls.mp3` |
| Vael-bryna (The First Stoop) | High Drakonic | The Interregnum (Year 4, the Scavenger Wars) | `drakonic-the-first-stoop.mp3` |
| Sevrin (Rejection-Fear) | High Drakonic | Year 33 (after the ban-shame winter of Year 31) | `drakonic-rejection-fear.mp3` |
| Handle wa Credit-Ping (The Name Is Written) | Kwind Brass-Jargon | Before the Crownfall (c. 322 BF) | `kwind-the-name-is-written.mp3` |
| Doors: Log Lock-Live (Minute One) | Kwind Brass-Jargon | Year 0 to Year 1 (Event Zero and the Liquidation) | `kwind-minute-one.mp3` |
| Shift-Bell: Run (The Last Stroke) | Kwind Brass-Jargon | Year 22 (the Interregnum: the Shift-Bell Rising) | `kwind-the-last-stroke.mp3` |
| Up-Credit: Null (Hope Is Unverified) | Kwind Brass-Jargon | Year 33 (the Dim Shifts) | `kwind-hope-is-unverified.mp3` |

The shuffle treats all 26 tracks alike; the game still opens on La Felure Demure.

## The creator's six

Display titles follow the creator's supplied list. Original bytes and embedded
tags remain unchanged, including track three's original title spelling. Only
track three supplies an artist tag (`myles4miles`); other tracks display the
collection label “Crownfall soundtrack.” `provenance.json` records original
filenames, durations, sizes and SHA-256 hashes without attachment paths.

## Playback and controls

`CrownfallMenuAudio` owns the existing Master, Music and Effects buses. The
soundtrack player streams one media element through Music; it does not decode
all the songs into memory. Each shuffled cycle uses every track once and avoids
an immediate repeat when the next cycle begins.

A trusted input unlocks browser audio. Menu navigation waits only for context
activation where necessary, never for an MP3 download or playback promise.
Music begins only when its graph is available and its controls permit it.
Master/Music mute and app suspension pause the current track. Resume keeps its
position and announcement sequence; it does not pretend a new song started.
Effects remain on their separate bus. Audio Settings provides a persistent
Next track action and current playback information.

## Now Playing

Both adapters announce a newly audible track with its title and supplied artist
or collection. The brief notification has no interactive controls and cannot
steal pointer or hand input. It is suppressed during obstructing panels,
onboarding, conversations, pause, hidden or loading states. The calm Ealdholt
village overview permits it. Suppressed sequences are consumed, so returning
from another surface does not replay an old notification.

Native uses a manifest-backed world-space UIKitML notice with no Ray/Poke
components. It follows the menu's comfort settings; it is not attached to the
head. Its generated source is `scripts/generate-quest-now-playing.ts`.

## Verification

Run the audio tests, both application builds, `npm run check:sync` and
`npm run check:legacy:lazy` after changes. Asset sync verifies both app copies
against the recorded upload hashes, rather than only comparing the copies.

Actual interaction checks must use real gestures and media playback. A passing
unit test or an autoplay override does not establish browser playback. Native
emulator evidence does not establish physical headset tracking, comfort or
performance. Keep local recordings, capture images and synthetic save fixtures
out of commits.
