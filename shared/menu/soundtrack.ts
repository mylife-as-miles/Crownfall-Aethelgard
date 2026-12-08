export interface CrownfallTrack {
  readonly id: string;
  readonly title: string;
  readonly artist?: string;
  /** Relative to the application's public deployment directory. */
  readonly src: string;
  readonly durationSeconds: number;
}

export const STARTUP_TRACK_ID = 'la-felure-demure';

// The first six follow the creator's supplied playlist; the twenty Songs of the
// Interregnum follow them. MP3 bytes are kept as delivered; recorded sizes and
// hashes live beside the public audio.
export const CROWNFALL_SOUNDTRACK: readonly CrownfallTrack[] = Object.freeze([
  { id: 'sanguis-et-terra', title: 'Sanguis et Terra', src: 'audio/soundtrack/sanguis-et-terra.mp3', durationSeconds: 182.282375 },
  { id: 'le-roi-muet', title: 'Le Roi Muet', src: 'audio/soundtrack/le-roi-muet.mp3', durationSeconds: 163.448125 },
  { id: 'la-felure-demure', title: 'La Felure Demure', artist: 'myles4miles', src: 'audio/soundtrack/la-felure-demure.mp3', durationSeconds: 168.84 },
  { id: 'krom-shahid', title: 'Krom Shahid', src: 'audio/soundtrack/krom-shahid.mp3', durationSeconds: 127.738708 },
  { id: 'cyning-slieht', title: 'Cyning Slieht', src: 'audio/soundtrack/cyning-slieht.mp3', durationSeconds: 176.1175 },
  { id: 'slay-the-iron-slave', title: 'Slay the Iron Slave', src: 'audio/soundtrack/slay-the-iron-slave.mp3', durationSeconds: 155.872583 },
  // Songs of the Interregnum: twenty songs sung in the five languages of the Ash & Aether Linguistic Atlas,
  // four per language, on stories from the chronicles (made with Lyria 3.5; see provenance.json).
  { id: 'korvenic-the-hour-the-bell-rings', title: 'El Tolea se el Carilel Sonne (The Hour the Bell Rings)', artist: 'High Korvenic · Songs of the Interregnum', src: 'audio/soundtrack/korvenic-the-hour-the-bell-rings.mp3', durationSeconds: 177.345306 },
  { id: 'korvenic-strike', title: 'Va-drinch-t! (Strike!)', artist: 'High Korvenic · Songs of the Interregnum', src: 'audio/soundtrack/korvenic-strike.mp3', durationSeconds: 158.171429 },
  { id: 'korvenic-the-bell-does-not-stop', title: 'Cloch\' Vreuche Pas (The Bell Does Not Stop)', artist: 'High Korvenic · Songs of the Interregnum', src: 'audio/soundtrack/korvenic-the-bell-does-not-stop.mp3', durationSeconds: 177.763265 },
  { id: 'korvenic-the-fractured-bell', title: 'Ix Carilix (The Fractured Bell)', artist: 'High Korvenic · Songs of the Interregnum', src: 'audio/soundtrack/korvenic-the-fractured-bell.mp3', durationSeconds: 181.368163 },
  { id: 'kharzani-the-night-of-lamps', title: 'Al-Taral di al-Masrajin (The Night of Lamps)', artist: 'Kharzani · Songs of the Interregnum', src: 'audio/soundtrack/kharzani-the-night-of-lamps.mp3', durationSeconds: 181.054694 },
  { id: 'kharzani-light-the-engine', title: 'Ihriq al-Arbayam (Light the Engine)', artist: 'Kharzani · Songs of the Interregnum', src: 'audio/soundtrack/kharzani-light-the-engine.mp3', durationSeconds: 181.420408 },
  { id: 'kharzani-the-salt-lantern', title: 'Masraj di al-Milh (The Salt Lantern)', artist: 'Kharzani · Songs of the Interregnum', src: 'audio/soundtrack/kharzani-the-salt-lantern.mp3', durationSeconds: 176.248163 },
  { id: 'kharzani-sleep-child', title: 'Iqwiq, Qalaj (Sleep, Child)', artist: 'Kharzani · Songs of the Interregnum', src: 'audio/soundtrack/kharzani-sleep-child.mp3', durationSeconds: 174.863673 },
  { id: 'old-aethel-rivergarths-lament', title: 'Rivergarthes Geot (Rivergarth\'s Lament)', artist: 'Old Aethel · Songs of the Interregnum', src: 'audio/soundtrack/old-aethel-rivergarths-lament.mp3', durationSeconds: 166.217143 },
  { id: 'old-aethel-eight-blood-seals', title: 'Eahta Blod-Sealar (Eight Blood-Seals)', artist: 'Old Aethel · Songs of the Interregnum', src: 'audio/soundtrack/old-aethel-eight-blood-seals.mp3', durationSeconds: 162.76898 },
  { id: 'old-aethel-eleven-at-cold-harrow', title: 'Ellefen at Cold Harrow (Eleven at Cold Harrow)', artist: 'Old Aethel · Songs of the Interregnum', src: 'audio/soundtrack/old-aethel-eleven-at-cold-harrow.mp3', durationSeconds: 181.76 },
  { id: 'old-aethel-sleep-child-of-ealdholt', title: 'Blaca, Ealdholtes Cild (Sleep, Child of Ealdholt)', artist: 'Old Aethel · Songs of the Interregnum', src: 'audio/soundtrack/old-aethel-sleep-child-of-ealdholt.mp3', durationSeconds: 180.140408 },
  { id: 'drakonic-do-not-wake', title: 'Na Aelyr (Do Not Wake)', artist: 'High Drakonic · Songs of the Interregnum', src: 'audio/soundtrack/drakonic-do-not-wake.mp3', durationSeconds: 178.99102 },
  { id: 'drakonic-the-sky-falls', title: 'Vael Aryth (The Sky Falls)', artist: 'High Drakonic · Songs of the Interregnum', src: 'audio/soundtrack/drakonic-the-sky-falls.mp3', durationSeconds: 160.757551 },
  { id: 'drakonic-the-first-stoop', title: 'Vael-bryna (The First Stoop)', artist: 'High Drakonic · Songs of the Interregnum', src: 'audio/soundtrack/drakonic-the-first-stoop.mp3', durationSeconds: 151.013878 },
  { id: 'drakonic-rejection-fear', title: 'Sevrin (Rejection-Fear)', artist: 'High Drakonic · Songs of the Interregnum', src: 'audio/soundtrack/drakonic-rejection-fear.mp3', durationSeconds: 172.930612 },
  { id: 'kwind-the-name-is-written', title: 'Handle wa Credit-Ping (The Name Is Written)', artist: 'Kwind Brass-Jargon · Songs of the Interregnum', src: 'audio/soundtrack/kwind-the-name-is-written.mp3', durationSeconds: 177.81551 },
  { id: 'kwind-minute-one', title: 'Doors: Log Lock-Live (Minute One)', artist: 'Kwind Brass-Jargon · Songs of the Interregnum', src: 'audio/soundtrack/kwind-minute-one.mp3', durationSeconds: 181.420408 },
  { id: 'kwind-the-last-stroke', title: 'Shift-Bell: Run (The Last Stroke)', artist: 'Kwind Brass-Jargon · Songs of the Interregnum', src: 'audio/soundtrack/kwind-the-last-stroke.mp3', durationSeconds: 156.342857 },
  { id: 'kwind-hope-is-unverified', title: 'Up-Credit: Null (Hope Is Unverified)', artist: 'Kwind Brass-Jargon · Songs of the Interregnum', src: 'audio/soundtrack/kwind-hope-is-unverified.mp3', durationSeconds: 180.897959 },
].map(track => Object.freeze(track)));

/** The adapter supplies an absolute public base, including its deployment path.
 * Each result is a fresh descriptor; resolving never changes the shared list. */
export function resolveCrownfallSoundtrack(baseUrl: string | URL): CrownfallTrack[] {
  const base = new URL(baseUrl);
  base.search = '';
  base.hash = '';
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  return CROWNFALL_SOUNDTRACK.map(track => ({ ...track, src: new URL(track.src, base).href }));
}

export const NOW_PLAYING_COPY = Object.freeze({
  nowPlaying: 'Now playing',
  collection: 'Crownfall soundtrack',
  nextTrack: 'Next track',
  paused: 'Paused',
  unavailable: 'Music unavailable',
});
