/**
 * Turns a MusicBrainz recording lookup into a tag patch, as Picard tags files.
 *
 * The patch uses the common property names of music-metadata, so it can be passed to its `updateFile()`,
 * but this module does not depend on music-metadata.
 *
 * @module musicbrainz-api/tags
 */

import type { IArtistCredit, IMedium, IRecording, IRelation, IRelease, ITrack, IWork } from './musicbrainz.types.js';
import type { RecordingIncludes } from './musicbrainz-api.js';

/**
 * Includes for a recording lookup which give everything `toTagPatch()` maps.
 */
export const RECORDING_TAG_INCLUDES: RecordingIncludes[] = [
  'artist-credits',
  'releases',
  'release-groups',
  'media',
  'genres',
  'isrcs',
  'artist-rels',
  'work-rels',
  'work-level-rels'
];

/**
 * A text tag: a value sets it, `null` removes it.
 */
export type TagText = string | string[] | null;

/**
 * Number and total, as for the track and the disc.
 * A missing property leaves the existing value untouched, `null` removes it.
 */
export interface ITagNumberPair {
  no?: number | null;
  of?: number | null;
}

/**
 * Tags under music-metadata's common property names.
 *
 * A missing property leaves the existing tag untouched, `null` removes it.
 */
export interface ITagPatch {
  title?: TagText;
  artist?: TagText;
  artists?: TagText;
  albumArtist?: TagText;
  albumArtists?: TagText;
  album?: TagText;
  date?: TagText;
  originalDate?: TagText;
  originalYear?: number | null;
  genres?: TagText;
  composers?: TagText;
  lyricists?: TagText;
  writers?: TagText;
  conductors?: TagText;
  arrangers?: TagText;
  producers?: TagText;
  engineers?: TagText;
  mixers?: TagText;
  remixers?: TagText;
  isrcs?: TagText;
  track?: ITagNumberPair | null;
  disk?: ITagNumberPair | null;
  releaseCountry?: TagText;
  releaseStatus?: TagText;
  releaseType?: TagText;
  barcode?: TagText;
  media?: TagText;
  labels?: TagText;
  catalogNumber?: TagText;
  acoustId?: TagText;
  mbRecordingId?: TagText;
  mbReleaseTrackId?: TagText;
  mbReleaseId?: TagText;
  mbReleaseGroupId?: TagText;
  mbArtistId?: TagText;
  mbAlbumArtistId?: TagText;
  mbWorkId?: TagText;
}

export interface ITagPatchOptions {
  /**
   * The release to tag the recording as part of:
   * the MBID of one of the recording's releases,
   * or a release from a release lookup with `recordings`, `artist-credits`, `release-groups`, `media` and `labels`,
   * which also gives the labels, catalog numbers and number of discs.
   * Without a release, the release identifiers are removed, as they may belong to another recording.
   */
  release?: string | IRelease;
  /**
   * AcoustID of the recording, when it was identified by its fingerprint.
   */
  acoustId?: string;
  /**
   * Most genres to write, by vote count. Default: 5.
   */
  maxGenres?: number;
}

type CreditTag =
  | 'composers'
  | 'lyricists'
  | 'writers'
  | 'conductors'
  | 'arrangers'
  | 'producers'
  | 'engineers'
  | 'mixers'
  | 'remixers';

/**
 * Recording-artist relationship types per tag, as Picard maps them.
 * See https://musicbrainz.org/relationships/artist-recording
 */
const recordingCredits: Partial<Record<CreditTag, string[]>> = {
  conductors: ['conductor'],
  arrangers: ['arranger', 'instrument arranger', 'orchestrator', 'vocal arranger'],
  producers: ['producer'],
  engineers: ['engineer', 'audio', 'mastering', 'recording', 'sound'],
  mixers: ['mix'],
  remixers: ['remixer']
};

/**
 * Work-artist relationship types per tag, as Picard maps them.
 * See https://musicbrainz.org/relationships/artist-work
 */
const workCredits: Partial<Record<CreditTag, string[]>> = {
  composers: ['composer'],
  lyricists: ['lyricist'],
  writers: ['writer']
};

/**
 * Join an artist credit into one string, as Picard writes the `artist` tag: each name followed by its join phrase.
 * @param artistCredits Artist credit of a recording, track, release or release group
 * @returns For example `Simon & Garfunkel`
 */
export function formatArtistCredit(artistCredits: readonly IArtistCredit[]): string {
  return artistCredits.map(credit => `${credit.name}${credit.joinphrase ?? ''}`).join('');
}

/**
 * Compare releases by preference:
 * official releases first, then albums, EPs and singles, then other types and releases with a secondary type, such as compilations;
 * then the earliest, with undated releases last.
 * Without a status, a release counts as official.
 * Use with `Array.prototype.sort()`.
 */
export function compareReleases(a: IRelease, b: IRelease): number {
  const rankDifference = releaseRank(a) - releaseRank(b);
  if (rankDifference !== 0) {
    return rankDifference;
  }
  const dateA = a.date || '￿';
  const dateB = b.date || '￿';
  return dateA < dateB ? -1 : dateA > dateB ? 1 : 0;
}

/**
 * Sort releases by preference, as `compareReleases()` orders them.
 * @returns A sorted copy
 */
export function sortReleases<T extends IRelease>(releases: readonly T[]): T[] {
  return [...releases].sort(compareReleases);
}

function releaseRank(release: IRelease): number {
  const releaseGroup = release['release-group'];
  const typeRank =
    (releaseGroup?.['secondary-types'] ?? []).length > 0
      ? 3
      : (({ Album: 0, EP: 1, Single: 2 } as Record<string, number>)[releaseGroup?.['primary-type'] ?? ''] ?? 3);
  const statusRank = !release.status || release.status === 'Official' ? 0 : 4;
  return statusRank + typeRank;
}

/**
 * Turn a recording lookup into a tag patch under music-metadata's common property names.
 *
 * Request the recording with `RECORDING_TAG_INCLUDES`.
 * A tag the lookup does not give is left out of the patch, so the file keeps it;
 * a tag the lookup gives without a value is `null`, so the file loses it.
 * Credits and genres are left out when MusicBrainz has none, as they may have been entered by hand.
 *
 * @param recording Recording lookup result
 * @param options Release, AcoustID and number of genres
 * @returns The patch
 */
export function toTagPatch(recording: IRecording, options: ITagPatchOptions = {}): ITagPatch {
  const works = performedWorks(recording);
  const patch: ITagPatch = {
    title: recording.title,
    ...artistTags(recording['artist-credit']),
    mbRecordingId: recording.id
  };
  if (recording.relations) {
    patch.mbWorkId = works[0]?.id ?? null;
  }
  if (recording.isrcs) {
    patch.isrcs = recording.isrcs.length > 0 ? [...recording.isrcs] : null;
  }
  if (options.acoustId !== undefined) {
    patch.acoustId = options.acoustId;
  }

  const genres = [...(recording.genres ?? [])]
    .sort((a, b) => b.count - a.count)
    .slice(0, options.maxGenres ?? 5)
    .map(genre => genre.name);
  if (genres.length > 0) {
    patch.genres = genres;
  }

  Object.assign(patch, credits(recording.relations ?? [], recordingCredits));
  Object.assign(
    patch,
    credits(
      works.flatMap(work => work.relations ?? []),
      workCredits
    )
  );

  if (options.release === undefined) {
    patch.mbReleaseId = null;
    patch.mbReleaseGroupId = null;
    patch.mbReleaseTrackId = null;
    patch.mbAlbumArtistId = null;
    return patch;
  }

  const release = typeof options.release === 'string' ? findRelease(recording, options.release) : options.release;
  Object.assign(patch, releaseTags(recording, release));
  return patch;
}

function findRelease(recording: IRecording, releaseId: string): IRelease {
  const release = recording.releases?.find(release => release.id === releaseId);
  if (!release) {
    throw new Error(`Recording ${recording.id} is not on release ${releaseId}`);
  }
  return release;
}

function artistTags(artistCredits: IArtistCredit[] | undefined): ITagPatch {
  if (!artistCredits) {
    return {};
  }
  return {
    artist: artistCredits.length > 0 ? formatArtistCredit(artistCredits) : null,
    artists: artistCredits.length > 0 ? artistCredits.map(credit => credit.name) : null,
    mbArtistId: textList(artistCredits.map(credit => credit.artist?.id))
  };
}

function performedWorks(recording: IRecording): IWork[] {
  return (recording.relations ?? [])
    .filter(relation => relation.type === 'performance' && relation.work !== undefined)
    .map(relation => relation.work as IWork);
}

function credits(relations: IRelation[], relationTypes: Partial<Record<CreditTag, string[]>>): ITagPatch {
  const patch: ITagPatch = {};
  for (const [tag, types] of Object.entries(relationTypes) as [CreditTag, string[]][]) {
    const names = relations
      .filter(relation => types.includes(relation.type) && relation.artist !== undefined)
      .map(relation => relation['target-credit'] || relation.artist?.name);
    const uniqueNames = [...new Set(names.filter((name): name is string => !!name))];
    if (uniqueNames.length > 0) {
      patch[tag] = uniqueNames;
    }
  }
  return patch;
}

/**
 * Find the medium and track of the recording on the release.
 * A release from a recording lookup lists only the medium and track of that recording;
 * a release from a release lookup lists all media and tracks, with their recordings, including a pregap track and data tracks.
 * @returns The medium and track, and whether the release lists all of its media; `undefined` when the recording is not found
 */
function findTrack(
  recording: IRecording,
  release: IRelease
): { medium: IMedium; track: ITrack; allMedia: boolean } | undefined {
  const media = release.media ?? [];
  for (const medium of media) {
    const tracks = [
      ...(medium.pregap ? [medium.pregap] : []),
      ...(medium.tracks ?? []),
      ...(medium['data-tracks'] ?? [])
    ];
    const track = tracks.find(track => track.recording?.id === recording.id);
    if (track) {
      return { medium, track, allMedia: true };
    }
  }
  if (media.length === 1 && media[0].tracks?.length === 1 && media[0].tracks[0].recording === undefined) {
    return { medium: media[0], track: media[0].tracks[0], allMedia: false };
  }
  return undefined;
}

function releaseTags(recording: IRecording, release: IRelease): ITagPatch {
  const found = findTrack(recording, release);
  const releaseGroup = release['release-group'];
  const patch: ITagPatch = {
    album: release.title,
    mbReleaseId: release.id,
    mbReleaseTrackId: found?.track.id ?? null,
    date: release.date || null
  };

  if (found) {
    const { medium, track } = found;
    // As Picard: the title and artist as credited on the release
    patch.title = track.title;
    Object.assign(patch, artistTags(track['artist-credit']));
    patch.track = { no: track.position ?? null, of: medium['track-count'] ?? null };
    patch.disk = { no: medium.position ?? null };
    patch.media = medium.format || null;
  }
  // A release lookup gives no medium count, but lists all media
  const mediumCount = release['medium-count'] ?? (found?.allMedia ? release.media?.length : undefined);
  if (mediumCount !== undefined) {
    patch.disk = { ...patch.disk, of: mediumCount };
  }

  const albumArtistCredits =
    release['artist-credit'] && release['artist-credit'].length > 0
      ? release['artist-credit']
      : recording['artist-credit'];
  if (albumArtistCredits) {
    patch.albumArtist = albumArtistCredits.length > 0 ? formatArtistCredit(albumArtistCredits) : null;
    patch.albumArtists = albumArtistCredits.length > 0 ? albumArtistCredits.map(credit => credit.name) : null;
    patch.mbAlbumArtistId = textList(albumArtistCredits.map(credit => credit.artist?.id));
  }

  if (releaseGroup) {
    patch.mbReleaseGroupId = releaseGroup.id;
    const originalDate = releaseGroup['first-release-date'];
    patch.originalDate = originalDate || null;
    const originalYear = Number.parseInt(originalDate?.substring(0, 4) ?? '', 10);
    patch.originalYear = Number.isNaN(originalYear) ? null : originalYear;
    patch.releaseType = textList(
      [releaseGroup['primary-type'], ...(releaseGroup['secondary-types'] ?? [])].map(type => type?.toLowerCase())
    );
  } else {
    patch.mbReleaseGroupId = null;
  }

  if (release.status !== undefined) {
    patch.releaseStatus = release.status ? release.status.toLowerCase() : null;
  }
  if (release.country !== undefined) {
    patch.releaseCountry = release.country || null;
  }
  if (release.barcode !== undefined) {
    patch.barcode = release.barcode || null;
  }

  const labelInfo = release['label-info'];
  if (labelInfo) {
    patch.labels = textList(labelInfo.map(info => info.label?.name));
    patch.catalogNumber = textList(labelInfo.map(info => info['catalog-number']));
  }
  return patch;
}

/**
 * The distinct, non-empty values, or `null` when there are none.
 */
function textList(values: (string | null | undefined)[]): string[] | null {
  const list = [...new Set(values.filter((value): value is string => !!value))];
  return list.length > 0 ? list : null;
}
