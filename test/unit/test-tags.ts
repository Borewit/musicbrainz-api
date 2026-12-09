import { assert } from 'chai';
import type { IArtistCredit, IRecording, IRelation, IRelease } from '../../lib/musicbrainz.types.js';
import {
  compareReleases,
  formatArtistCredit,
  RECORDING_TAG_INCLUDES,
  sortReleases,
  toTagPatch
} from '../../lib/tags.js';

const villagers = {
  name: 'Villagers',
  joinphrase: '',
  artist: { id: 'villagers-id', name: 'Villagers' }
} as IArtistCredit;

function createRelease(overrides: Partial<IRelease> = {}, medium: Record<string, unknown> = {}): IRelease {
  return {
    id: 'release-cd-gb',
    title: '{Awayland}',
    date: '2013-01-14',
    country: 'GB',
    status: 'Official',
    barcode: '5414939352451',
    'artist-credit': [villagers],
    'release-group': {
      id: 'release-group-1',
      title: '{Awayland}',
      'first-release-date': '2013-01-11',
      'primary-type': 'Album',
      'secondary-types': []
    },
    media: [
      {
        position: 1,
        format: 'CD',
        'track-count': 11,
        tracks: [{ id: 'release-track-1', position: 9, number: '9', title: 'Grateful Song', length: 0 }],
        ...medium
      }
    ],
    ...overrides
  } as IRelease;
}

function artistRelation(type: string, name: string, credit = ''): IRelation {
  return { type, 'target-type': 'artist', 'target-credit': credit, artist: { name } } as unknown as IRelation;
}

function createRecording(overrides: Partial<IRecording> = {}): IRecording {
  return {
    id: 'recording-1',
    title: 'Grateful Song',
    'artist-credit': [villagers],
    isrcs: ['GBCEL1200431'],
    genres: [
      { id: 'g1', name: 'rock', count: 1 },
      { id: 'g2', name: 'indie rock', count: 4 },
      { id: 'g3', name: 'folk rock', count: 2 },
      { id: 'g4', name: 'chamber pop', count: 1 }
    ],
    relations: [
      artistRelation('producer', 'Tommy McLaughlin'),
      artistRelation('producer', "Conor J. O'Brien"),
      artistRelation('mix', 'Tommy McLaughlin'),
      artistRelation('engineer', 'Tommy McLaughlin'),
      artistRelation('mastering', 'Tommy McLaughlin'),
      artistRelation('conductor', 'Someone', 'Credited Conductor'),
      {
        type: 'performance',
        'target-type': 'work',
        work: {
          id: 'work-1',
          title: 'Grateful Song',
          relations: [artistRelation('writer', "Conor J. O'Brien"), artistRelation('composer', 'A Composer')]
        }
      } as unknown as IRelation
    ],
    releases: [createRelease()],
    ...overrides
  } as IRecording;
}

describe('musicbrainz-api/tags', () => {
  describe('RECORDING_TAG_INCLUDES', () => {
    it('requests the releases with their media, and the artist and work relations', () => {
      assert.includeMembers(RECORDING_TAG_INCLUDES, [
        'artist-credits',
        'releases',
        'release-groups',
        'media',
        'genres',
        'isrcs',
        'artist-rels',
        'work-rels',
        'work-level-rels'
      ]);
    });
  });

  describe('formatArtistCredit', () => {
    it('joins the credited names with their join phrases', () => {
      const credit = [
        { name: 'Simon', joinphrase: ' & ', artist: { id: 's' } },
        { name: 'Garfunkel', joinphrase: '', artist: { id: 'g' } }
      ] as IArtistCredit[];
      assert.strictEqual(formatArtistCredit(credit), 'Simon & Garfunkel');
      assert.strictEqual(formatArtistCredit([]), '');
      assert.strictEqual(formatArtistCredit([{ name: 'Björk' } as IArtistCredit]), 'Björk');
    });
  });

  describe('toTagPatch without a release', () => {
    it('gives the recording tags', () => {
      const patch = toTagPatch(createRecording(), { acoustId: 'acoustid-1' });

      assert.strictEqual(patch.title, 'Grateful Song');
      assert.strictEqual(patch.artist, 'Villagers');
      assert.deepEqual(patch.artists, ['Villagers']);
      assert.deepEqual(patch.mbArtistId, ['villagers-id']);
      assert.deepEqual(patch.isrcs, ['GBCEL1200431']);
      assert.strictEqual(patch.mbRecordingId, 'recording-1');
      assert.strictEqual(patch.mbWorkId, 'work-1');
      assert.strictEqual(patch.acoustId, 'acoustid-1');
    });

    it('gives the genres with the most votes first', () => {
      assert.deepEqual(toTagPatch(createRecording()).genres, ['indie rock', 'folk rock', 'rock', 'chamber pop']);
      assert.deepEqual(toTagPatch(createRecording(), { maxGenres: 3 }).genres, ['indie rock', 'folk rock', 'rock']);
    });

    it('credits the recording artists and, from the work, its composers and writers', () => {
      const patch = toTagPatch(createRecording());

      assert.deepEqual(patch.composers, ['A Composer']);
      assert.deepEqual(patch.writers, ["Conor J. O'Brien"]);
      assert.deepEqual(patch.conductors, ['Credited Conductor']);
      assert.deepEqual(patch.producers, ['Tommy McLaughlin', "Conor J. O'Brien"]);
      assert.deepEqual(patch.engineers, ['Tommy McLaughlin']);
      assert.deepEqual(patch.mixers, ['Tommy McLaughlin']);
      assert.notProperty(patch, 'lyricists');
      assert.notProperty(patch, 'arrangers');
      assert.notProperty(patch, 'remixers');
    });

    it('removes the release identifiers, and leaves the other release tags alone', () => {
      const patch = toTagPatch(createRecording());

      assert.isNull(patch.mbReleaseId);
      assert.isNull(patch.mbReleaseGroupId);
      assert.isNull(patch.mbReleaseTrackId);
      assert.isNull(patch.mbAlbumArtistId);
      for (const tag of ['album', 'albumArtist', 'track', 'disk', 'date', 'releaseType', 'barcode', 'labels']) {
        assert.notProperty(patch, tag);
      }
    });

    it('removes the identifiers which the recording does not have', () => {
      const patch = toTagPatch(createRecording({ relations: [], isrcs: [] }));

      assert.isNull(patch.mbWorkId);
      assert.isNull(patch.isrcs);
      assert.notProperty(patch, 'acoustId');
    });

    it('leaves out what the lookup did not include', () => {
      const patch = toTagPatch({ id: 'recording-1', title: 'Grateful Song' } as IRecording);

      assert.deepEqual(patch, {
        title: 'Grateful Song',
        mbRecordingId: 'recording-1',
        mbReleaseId: null,
        mbReleaseGroupId: null,
        mbReleaseTrackId: null,
        mbAlbumArtistId: null
      });
    });
  });

  describe('toTagPatch with a release', () => {
    it('gives the release tags of one of the recording’s releases', () => {
      const patch = toTagPatch(createRecording(), { release: 'release-cd-gb' });

      assert.deepInclude(patch, {
        album: '{Awayland}',
        albumArtist: 'Villagers',
        albumArtists: ['Villagers'],
        mbAlbumArtistId: ['villagers-id'],
        mbReleaseId: 'release-cd-gb',
        mbReleaseGroupId: 'release-group-1',
        mbReleaseTrackId: 'release-track-1',
        track: { no: 9, of: 11 },
        disk: { no: 1 },
        date: '2013-01-14',
        originalDate: '2013-01-11',
        originalYear: 2013,
        releaseCountry: 'GB',
        releaseStatus: 'official',
        releaseType: ['album'],
        barcode: '5414939352451',
        media: 'CD'
      });
      // A recording lookup gives no labels
      assert.notProperty(patch, 'labels');
      assert.notProperty(patch, 'catalogNumber');
    });

    it('gives the title and artist as credited on the release', () => {
      const release = createRelease(
        {},
        {
          tracks: [
            {
              id: 'release-track-1',
              position: 9,
              number: '9',
              title: 'Grateful Song (Remastered)',
              'artist-credit': [{ ...villagers, name: 'The Villagers' }]
            }
          ]
        }
      );
      const patch = toTagPatch(createRecording({ releases: [release] }), { release: 'release-cd-gb' });

      assert.strictEqual(patch.title, 'Grateful Song (Remastered)');
      assert.strictEqual(patch.artist, 'The Villagers');
    });

    it('writes the primary and secondary release types in lowercase', () => {
      const release = createRelease({
        'release-group': {
          id: 'rg',
          title: 'Best of',
          'primary-type': 'Album',
          'secondary-types': ['Compilation', 'Live']
        }
      });
      const patch = toTagPatch(createRecording({ releases: [release] }), { release: 'release-cd-gb' });

      assert.deepEqual(patch.releaseType, ['album', 'compilation', 'live']);
      assert.isNull(patch.originalDate);
      assert.isNull(patch.originalYear);
    });

    it('takes the album artists from the recording when the release credits none', () => {
      const release = createRelease({ 'artist-credit': [] });
      const patch = toTagPatch(createRecording({ releases: [release] }), { release: 'release-cd-gb' });

      assert.strictEqual(patch.albumArtist, 'Villagers');
      assert.deepEqual(patch.mbAlbumArtistId, ['villagers-id']);
    });

    it('removes the release tags the release has no value for', () => {
      const release = createRelease({ barcode: '', country: null, date: '' }, { format: null });
      const patch = toTagPatch(createRecording({ releases: [release] }), { release: 'release-cd-gb' });

      assert.isNull(patch.barcode);
      assert.isNull(patch.releaseCountry);
      assert.isNull(patch.date);
      assert.isNull(patch.media);
    });

    it('gives the labels, catalog numbers and disc count of a release lookup', () => {
      const release = createRelease(
        {
          'label-info': [
            { label: { name: 'Domino' } as never, 'catalog-number': 'WIGCD300' },
            { label: { name: 'Domino' } as never, 'catalog-number': null },
            { label: null, 'catalog-number': 'WIGLP300' }
          ],
          media: [
            {
              position: 1,
              format: 'CD',
              'track-count': 11,
              tracks: [
                {
                  id: 'other-track',
                  position: 1,
                  number: '1',
                  title: 'Nothing Arrived',
                  length: 0,
                  recording: { id: 'other' } as IRecording
                }
              ]
            },
            {
              position: 2,
              format: 'CD',
              'track-count': 5,
              tracks: [
                {
                  id: 'disc-2-track',
                  position: 3,
                  number: '3',
                  title: 'Grateful Song (demo)',
                  length: 0,
                  recording: { id: 'recording-1' } as IRecording
                }
              ]
            }
          ]
        },
        {}
      );
      const patch = toTagPatch(createRecording({ releases: [] }), { release });

      assert.deepInclude(patch, {
        title: 'Grateful Song (demo)',
        mbReleaseTrackId: 'disc-2-track',
        track: { no: 3, of: 5 },
        disk: { no: 2, of: 2 },
        labels: ['Domino'],
        catalogNumber: ['WIGCD300', 'WIGLP300']
      });
    });

    it('removes the release track when the recording is not on the given release', () => {
      const release = createRelease({}, { tracks: [{ id: 't', position: 1, title: 'x', recording: { id: 'other' } }] });
      const patch = toTagPatch(createRecording(), { release });

      assert.isNull(patch.mbReleaseTrackId);
      assert.notProperty(patch, 'track');
      assert.notProperty(patch, 'disk');
    });

    it('takes the disc total from the medium count when the release gives one', () => {
      const release = createRelease({ 'medium-count': 3 });
      const patch = toTagPatch(createRecording({ releases: [release] }), { release: 'release-cd-gb' });

      assert.deepEqual(patch.disk, { no: 1, of: 3 });
    });

    it('finds a recording which is the pregap track of a release lookup', () => {
      const release = createRelease(
        {},
        {
          pregap: {
            id: 'pregap-track',
            position: 0,
            number: '0',
            title: 'Hidden Track',
            length: 0,
            recording: { id: 'recording-1' }
          },
          tracks: [{ id: 'track-1', position: 1, number: '1', title: 'Other', length: 0, recording: { id: 'other' } }]
        }
      );
      const patch = toTagPatch(createRecording({ releases: [] }), { release });

      assert.deepInclude(patch, {
        title: 'Hidden Track',
        mbReleaseTrackId: 'pregap-track',
        track: { no: 0, of: 11 },
        disk: { no: 1, of: 1 }
      });
    });

    it('removes the tags a sparse release has no value for', () => {
      const recording = createRecording({
        'artist-credit': [],
        relations: [{ type: 'performance', 'target-type': 'work', work: { id: 'work-2' } } as unknown as IRelation]
      });
      const release = {
        id: 'sparse',
        title: 'Sparse',
        status: null,
        'artist-credit': [],
        media: [{ 'track-count': 1, tracks: [{ id: 'track-x', number: '1', title: 'Untitled', length: 0 }] }]
      } as unknown as IRelease;
      const patch = toTagPatch({ ...recording, releases: [release] }, { release: 'sparse' });

      assert.deepInclude(patch, {
        artist: null,
        artists: null,
        mbArtistId: null,
        albumArtist: null,
        albumArtists: null,
        mbAlbumArtistId: null,
        mbWorkId: 'work-2',
        mbReleaseGroupId: null,
        releaseStatus: null,
        track: { no: null, of: 1 },
        disk: { no: null },
        media: null
      });
      assert.notProperty(patch, 'composers');
      assert.notProperty(patch, 'releaseType');
    });

    it('leaves out the release types of a release group without them', () => {
      const release = createRelease({ 'release-group': { id: 'rg', title: 'rg', 'primary-type': null } });
      const patch = toTagPatch(createRecording({ releases: [release] }), { release: 'release-cd-gb' });

      assert.isNull(patch.releaseType);
      assert.strictEqual(patch.mbReleaseGroupId, 'rg');
    });

    it('finds no track on a release without media', () => {
      const patch = toTagPatch(createRecording(), { release: createRelease({ media: undefined }) });

      assert.isNull(patch.mbReleaseTrackId);
      assert.notProperty(patch, 'track');
    });

    it('rejects a release MBID the recording is not on', () => {
      assert.throws(
        () => toTagPatch(createRecording(), { release: 'release-x' }),
        'Recording recording-1 is not on release release-x'
      );
    });
  });

  describe('compareReleases', () => {
    it('orders official albums first, then EPs, singles and other albums, then by date', () => {
      const releases = [
        createRelease({ id: 'promo', status: 'Promotion' }),
        createRelease({
          id: 'compilation',
          'release-group': { id: 'c', title: 'c', 'primary-type': 'Album', 'secondary-types': ['Compilation'] }
        }),
        createRelease({ id: 'single', 'release-group': { id: 's', title: 's', 'primary-type': 'Single' } }),
        createRelease({ id: 'ep', 'release-group': { id: 'e', title: 'e', 'primary-type': 'EP' } }),
        createRelease({ id: 'album-2020', date: '2020' }),
        createRelease({ id: 'album-undated', date: undefined }),
        createRelease({ id: 'album-2013', date: '2013-01-14' }),
        createRelease({ id: 'no-status', status: undefined, date: '2014' })
      ];

      assert.deepEqual(
        sortReleases(releases).map(release => release.id),
        ['album-2013', 'no-status', 'album-2020', 'album-undated', 'ep', 'single', 'compilation', 'promo']
      );
      assert.strictEqual(releases[0].id, 'promo', 'sortReleases() leaves its input as it was');
    });

    it('ranks a release without a release group as another type', () => {
      const withoutGroup = createRelease({ 'release-group': undefined });
      const single = createRelease({ 'release-group': { id: 's', title: 's', 'primary-type': 'Single' } });
      assert.isAbove(compareReleases(withoutGroup, single), 0);
    });

    it('ranks equal releases the same', () => {
      assert.strictEqual(compareReleases(createRelease(), createRelease()), 0);
    });
  });
});
