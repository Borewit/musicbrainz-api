[![Node.js CI](https://github.com/Borewit/musicbrainz-api/actions/workflows/nodejs-ci.yml/badge.svg)](https://github.com/Borewit/musicbrainz-api/actions/workflows/nodejs-ci.yml)
[![CodeQL](https://github.com/Borewit/musicbrainz-api/actions/workflows/github-code-scanning/codeql/badge.svg)](https://github.com/Borewit/musicbrainz-api/actions/workflows/github-code-scanning/codeql)
[![NPM version](https://img.shields.io/npm/v/musicbrainz-api.svg)](https://npmjs.org/package/musicbrainz-api)
[![npm downloads](http://img.shields.io/npm/dm/musicbrainz-api.svg)](https://www.npmcharts.com/compare/musicbrainz-api?interval=7&start=365)
[![codecov](https://codecov.io/gh/Borewit/musicbrainz-api/branch/master/graph/badge.svg)](https://codecov.io/gh/Borewit/musicbrainz-api)
[![Codacy Badge](https://app.codacy.com/project/badge/Grade/2bc47b2006454bae8c737991f152e518)](https://app.codacy.com/gh/Borewit/musicbrainz-api/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_grade)
[![Known Vulnerabilities](https://snyk.io/test/github/Borewit/musicbrainz-api/badge.svg?targetFile=package.json)](https://snyk.io/test/github/Borewit/musicbrainz-api?targetFile=package.json)
[![DeepScan grade](https://deepscan.io/api/teams/5165/projects/6991/branches/63373/badge/grade.svg)](https://deepscan.io/dashboard#view=project&tid=5165&pid=6991&bid=63373)

# musicbrainz-api

A MusicBrainz-API-client for reading and submitting metadata.

<img src="doc/musicbrainz-api-logo.png" width="40%" style="center"></img>

## Features
- **Access Metadata**: Retrieve detailed metadata from the [MusicBrainz database](https://musicbrainz.org/).
- **Submit metadata**: Easily submit new metadata to [MusicBrainz](https://musicbrainz.org/). 
- **Smart throttling**: Implements intelligent throttling, allowing bursts of requests while adhering to [MusicBrainz rate limits](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting).
- **TypeScript Definitions**: Fully typed with built-in [TypeScript](https://www.typescriptlang.org/) definitions for a seamless development experience.

## Compatibility

Module: version 8 migrated from [CommonJS](https://en.wikipedia.org/wiki/CommonJS) to [pure ECMAScript Module (ESM)](https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c).
The distributed JavaScript codebase is compliant with the [ECMAScript 2020 (11th Edition)](https://en.wikipedia.org/wiki/ECMAScript_version_history#11th_Edition_%E2%80%93_ECMAScript_2020) standard.

> [!NOTE]
> See also [CommonJS backward compatibility](#commonjs-backward-compatibility)

### Requirements
- Node.js: Requires [Node.js version 20](https://nodejs.org/en/about/previous-releases) or higher.
- Browser: Can be used in browser environments when bundled with a module bundler (not actively tested).

> [!NOTE]
> We are looking into making this package usable in the browser as well.

## Development

Use Node.js 24 and enable Corepack (`corepack enable`) to use the Yarn version pinned in `package.json`.
Install dependencies with `yarn install --immutable`.

- `yarn test` runs the mocked unit tests in `test/unit` with `tsx`. These tests require no credentials and reject unmocked network requests.
- `yarn build:dev` compiles the library and tests with TypeScript.
- `yarn test-coverage` runs the mocked tests with coverage.
- `yarn test-coverage:compiled` runs the compiled mocked tests with coverage, as in CI. Run `yarn build:dev` first.
- `yarn test:live` runs the live integration tests in `test/live`; `yarn test:live:compiled` runs their compiled equivalents.

Live integration tests run only when both `MBUSER` and `MBPWD` are non-empty credentials for an account on `test.musicbrainz.org`.
When either is unavailable, including fork PR workflows, the entire live suite is skipped before making any requests.
CI always runs the mocked suite, enforcing per-file coverage of at least 95% for lines, statements and functions, and 85% for branches.
Coverage reports include only the mocked suite so PR coverage does not depend on access to secrets or live services.

## Support the Project
If you find this project useful and would like to support its development, consider sponsoring or contributing:
 
- [Become a sponsor to Borewit](https://github.com/sponsors/Borewit)
 
- Buy me a coffee:
  
  <a href="https://www.buymeacoffee.com/borewit" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/default-orange.png" alt="Buy me A coffee" height="41" width="174"></a>

## Getting Started

### Identifying Your Application

MusicBrainz requires all API clients to [identify their application](https://wiki.musicbrainz.org/Development/XML_Web_Service/Version_2#User%20Data).
Ensure you set the User-Agent header by providing `appName`, `appVersion`, and `appContactInfo` when configuring the client.
This library will automatically handle this for you.

### Submitting metadata

If you plan to use this module for submitting metadata, please ensure you comply with [the MusicBrainz Code of conduct/Bots](https://wiki.musicbrainz.org/Code_of_Conduct/Bots).

## Example Usage

### Importing the Library

```js
import { MusicBrainzApi } from 'musicbrainz-api';

const mbApi = new MusicBrainzApi({
    appName: 'my-app',
    appVersion: '0.1.0',
    appContactInfo: 'user@mail.org',
});
```

> [!NOTE]
> See also [CommonJS backward compatibility](#commonjs-backward-compatibility)

### Configuration Options

```js
const config = {
    // Optional: MusicBrainz bot account credentials
    botAccount: {
        username: 'myUserName_bot',
        password: 'myPassword',
    },

    // Optional: API base URL (default: 'https://musicbrainz.org')
    baseUrl: 'https://musicbrainz.org',

    // Required: Application details
    appName: 'my-app',
    appVersion: '0.1.0',
    appContactInfo: 'user@mail.org',

    // Optional: OAuth Bearer access token for authenticated requests.
    // Requires an HTTPS `baseUrl`. For web-service requests, `botAccount` is not needed.
    // Submission scopes: `submit_isrc`, `submit_barcode`.
    accessToken: 'eyJ...',

    // Optional: Proxy settings (default: no proxy server)
    proxy: {
        host: 'localhost',
        port: 8888,
    },

    // Optional: Disable rate limiting (default: false)
    disableRateLimiting: false,

    // Optional: Set max number of request with X seconds
    //           (default: 15 requests every 18 seconds)
    rateLimit: [15, 18],

    // Optional: Maximum GET attempts, including the initial request (default: 10)
    // Set to 1 to disable retries
    retryLimit: 10,

    // Optional: Time limit for each request attempt in milliseconds (default: no limit)
    requestTimeout: 15000
};

const mbApi = new MusicBrainzApi(config);
```

## Accessing MusicBrainz Data

The MusicBrainz API allows you to look up various entities. Here’s how to use the lookup function:

## Lookup MusicBrainz Entities

You can use the lookup function, to look up an entity, when you have the MBID for that entity.
MusicBrainz API documentation: [MusicBrainz API - Lookups](https://wiki.musicbrainz.org/MusicBrainz_API#Lookups)

### Lookup Function

```js
const artist = await mbApi.lookup('artist', 'ab2528d9-719f-4261-8098-21849222a0f2', ['recordings']);
```

Genre and identifier lookups are also supported:

```typescript
const genre = await mbApi.lookup('genre', genreId);
const genres = await mbApi.getGenres({ limit: 25, offset: 0 });
const collectionGenres = await mbApi.browse('genre', { collection: collectionId });
const recordings = await mbApi.lookup('isrc', 'GBAAA9900303', ['artist-credits']);
const works = await mbApi.lookup('iswc', iswc);
const disc = await mbApi.lookup('discid', discId, ['recordings'], { cdstubs: 'no' });
```

Disc lookups return a disc with releases, a CD stub, or a release list for a fuzzy TOC match.
ISRC lookups return `{ isrc, recordings }`; ISWC lookups return a work list with `work-count` and `work-offset`.

Pass release type and status filters as the fourth lookup argument when including releases:

```typescript
const artistReleases = await mbApi.lookup('artist', artistId, ['releases'], {
  type: ['album', 'audio drama'],
  status: ['official']
});
```

Authenticated user data can be fetched with `getUserTags({ entity, id })` and `getUserRating({ entity, id })`.

Use `search()` with a Lucene `query` for scored search results and `browse()` with a linked entity ID for paginated
browse results. Existing `search()` calls with browse parameters remain supported and now infer the browse response type.
Search responses do not expand `inc`; fetch additional information through lookup or browse requests.

Return types are inferred from the request. Lookup and browse results expose their guaranteed fields directly, so
`artist['sort-name']`, `artist.ipis`, and `work.languages` need no optional checks. Search hits and nested references
use the shared entity interfaces because they can contain less information. Include-dependent properties such as
`media`, `relations`, and `releases` remain optional. In a complete result, `null` represents an unknown value; optional
properties can be omitted.


Arguments:
- entity (`string`): `'area'` | `'artist'` | `'collection'` | `'instrument'` | `'label'` | `'place'` | `'release'` | `'release-group'` | `'recording'` | `'series'` | `'work'` | `'url'` | `'event'` | `'genre'` | `'isrc'` | `'iswc'` | `'discid'`
- MBID (`string`): [(MusicBrainz identifier)](https://wiki.musicbrainz.org/MusicBrainz_Identifier)
- include arguments (`string[]`), see [Include arguments](#include-arguments)

#### Lookup URLs

There is special method to lookup URL entity / entities by one, or an array of URLs 
([MusicBrainz API documentation: url (by text)](https://musicbrainz.org/doc/MusicBrainz_API#url_(by_text))):

```js
const urls = await mbApi.lookupUrl(['https://open.spotify.com/track/2AMysGXOe0zzZJMtH3Nizb', 'https://open.spotify.com/track/78Teboqh9lPIxWlIW5RMQL']);
```

or 

```js
const url = await mbApi.lookupUrl('https://open.spotify.com/track/2AMysGXOe0zzZJMtH3Nizb');
```

Arguments:
- url (`string` | `string[]`): URL or array of URLs
- include arguments (`string[]`), see [Include arguments](#include-arguments)

Note that the return type is different, depending on if a single URL or an array of URLs is provided.

## Browse requests
Browse requests are a direct lookup of all the entities directly linked to another entity ("directly linked" here meaning it does not include entities linked by a relationship).

For example, browse _releases_:
```js

const artist_mbid = 'ab2528d9-719f-4261-8098-21849222a0f2';

const releases = await mbApi.browse('release', {
    track_artist:  artist_mbid,
    limit: 0,
    offset: 0,
  }, ['url-rels', 'isrcs', 'recordings']);
```

For the optional include arguments (`string[]`), see [Include arguments](#include-arguments).

### Browse artist

```js
const artists = await mbApi.browse('artist', query);
const artists = await mbApi.browse('artist', query, ['area', 'collection']);
```

| Query argument        | Query value        | 
|-----------------------|--------------------|  
| `query.area`          | Area MBID          |
| `query.collection`    | Collection MBID    |
| `query.recording`     | Recording MBID     |
| `query.release`       | Release MBID       |
| `query.release-group` | Release-group MBID |
| `query.work`          | Work MBID          |

### Browse collection
```js
const collections = await mbApi.browse('collection', query);
const collections = await mbApi.browse('collection', query, ['area', 'artist']);
```

| Query argument        | Query value        | 
|-----------------------|--------------------|  
| `query.area`          | Area MBID          |
| `query.artist`        | Artist MBID        |
| `query.editor`        | Editor MBID        |
| `query.event`         | Event MBID         |
| `query.label`         | Label MBID         |
| `query.place`         | Place MBID         |
| `query.recording`     | Recording MBID     |
| `query.release`       | Release MBID       |
| `query.release-group` | Release-group MBID |
| `query.work`          | Work MBID          |

### Browse events
```js
const events = await mbApi.browse('event', query);
const events = await mbApi.browse('instrument', query, ['area', 'artist']);
```

| Query argument        | Query value     | 
|-----------------------|-----------------|  
| `query.area`          | Area MBID       |
| `query.artist`        | Artist MBID     |
| `query.collection`    | Collection MBID |
| `query.place`         | Place MBID      |

### Browse instruments
```js
const instruments = await mbApi.browse('instrument', query);
const instruments = await mbApi.browse('instrument', query, ['collection']);
```

| Query argument        | Query value        | 
|-----------------------|--------------------|  
| `query.collection`    | Collection MBID    |

### Browse labels
```js
const labels = await mbApi.browse('label', query);
const places = await mbApi.browse('place', query, ['area', 'collection']);
```

| Query argument     | Query value     | 
|--------------------|-----------------|  
| `query.area`       | Area MBID       |
| `query.collection` | Collection MBID |
| `query.release`    | Release MBID    |

### Browse places
```js
const places = await mbApi.browse('place', query);
const places = await mbApi.browse('place', query, ['area', 'collection']);
```

| Query argument     | Query value     | 
|--------------------|-----------------|  
| `query.area`       | Area MBID       |
| `query.collection` | Collection MBID |

### Browse recordings
```js
const recordings = await mbApi.browse('recording', query, ['artist']);
```

| Query argument     | Query value     | 
|--------------------|-----------------|  
| `query.artist`     | Area MBID       |
| `query.collection` | Collection MBID |
| `query.release`    | Release MBID    |
| `query.work`       | Work MBID       |

### Browse releases
```js
const releases = await mbApi.browse('release', query);
const releases = await mbApi.browse('release', query, ['artist', 'track']);
```

| Query argument        | Query value        | 
|-----------------------|--------------------|  
| `query.area`          | Area MBID          |
| `query.artist`        | Artist MBID        |
| `query.editor`        | Editor MBID        |
| `query.event`         | Event MBID         |
| `query.label`         | Label MBID         |
| `query.place`         | Place MBID         |
| `query.recording`     | Recording MBID     |
| `query.release`       | Release MBID       |
| `query.release-group` | Release-group MBID |
| `query.work`          | Work MBID          |

### Browse release-groups
```js
const releaseGroups = await mbApi.browse('release-group', query);
const releaseGroups = await mbApi.browse('release-group', query, ['artist', 'release']);
```

| Query argument     | Query value     | 
|--------------------|-----------------|  
| `query.artist`     | Artist MBID     |
| `query.collection` | Collection MBID |
| `query.release`    | Release MBID    |

### Browse series
```js
const series = await mbApi.browse('series');
const series = await mbApi.browse('series', ['collection']);
```

| Query argument        | Query value        | 
|-----------------------|--------------------|  
| `query.area`          | Area MBID          |
| `query.artist`        | Artist MBID        |
| `query.editor`        | Editor MBID        |
| `query.event`         | Event MBID         |
| `query.label`         | Label MBID         |
| `query.place`         | Place MBID         |
| `query.recording`     | Recording MBID     |
| `query.release`       | Release MBID       |
| `query.release-group` | Release-group MBID |
| `query.work`          | Work MBID          |

### Browse works
```js
const works = await mbApi.browse('work');
const series = await mbApi.browse('series', ['artist', 'collection']);
```

| Query argument     | Query value     | 
|--------------------|-----------------|  
| `query.artist`     | Artist MBID     |
| `query.xollection` | Collection MBID |

### Browse urls
```js
const urls = await mbApi.browse('url');
const series = await mbApi.browse('series', ['artist', 'collection', 'artist-rels']);
```

| Query argument     | Query value     | 
|--------------------|-----------------|  
| `query.artist`     | Artist MBID     |
| `query.xollection` | Collection MBID |

## Search (query)

Implements [MusicBrainz API: Search](https://wiki.musicbrainz.org/MusicBrainz_API/Search).

There are different search fields depending on the entity.

### Search function

Searches can be performed using the generic search function: `query(entity: mb.EntityType, query: string | IFormData, offset?: number, limit?: number): Promise<entity>`

Arguments:
- Entity type, which can be one of:
  - `annotation`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Annotation)
  - `area`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Area)
  - `artist`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Artist)
  - `cdstub`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#CDStubs)
  - `event`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Event)
  - `instrument`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Instrument)
  - `label`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Label)
  - `place`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Place)
  - `recording`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Recording)
  - `release`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Release)
  - `release-group`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Release_Group)
  - `series`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Series)
  - `tag`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Tag)
  - `url`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#URL)
  - `work`: [search fields](https://wiki.musicbrainz.org/MusicBrainz_API/Search#Work)
- `query {query: string, offset: number, limit: number}`
  - `query.query`: supports the full Lucene Search syntax; you can find a detailed guide at [Lucene Search Syntax](https://lucene.apache.org/core/4_3_0/queryparser/org/apache/lucene/queryparser/classic/package-summary.html#package_description). For example, you can set conditions while searching for a name with the AND operator.
  - `query.offset`: optional, return search results starting at a given offset. Used for paging through more than one page of results.
  - `limit.query`: optional, an integer value defining how many entries should be returned. Only values between 1 and 100 (both inclusive) are allowed. If not given, this defaults to 25.

For example, to search for _release-group_: _"We Will Rock You"_ by _Queen_:
```js
const query = 'query=artist:"Queen" AND release:"We Will Rock You"';
const result = await mbApi.search('release-group', {query});
```

##### Example: search Île-de-France

```js
 mbApi.search('area', 'Île-de-France');
```

##### Example: search release by barcode

Search a release with the barcode 602537479870:
```js
 mbApi.search('release', {query: {barcode: 602537479870}});
```

##### Example: search by object

Same as previous example, but automatically serialize parameters to search query
```js
 mbApi.search('release', 'barcode: 602537479870');
```

##### Example: search artist by artist name

Search artist:
```js
const result = await mbApi.search('artist', {query: 'Stromae'});
```

##### Example: search release-group by artist name

Search release-group:
```js
const result = await mbApi.search('release-group', {query: 'Racine carrée'});
```

##### Example: search release-group by release-group and an artist

Search a combination of a release-group and an artist.
```js
const result = await mbApi.search('release-group', {artist: 'Racine carrée', releasegroup: 'Stromae'});
```

## Include arguments


### Subqueries

_Include Arguments_ which allow you to request more information to be included about the entity.

| entity           | supported _include arguments_                                              |
|------------------|----------------------------------------------------------------------------|
| `area`           |                                                                            |
| `artist`         | `recordings`, `releases`, `release-groups`, `works`                        |                             
| `collection`     | `user-collections` (includes private collections, requires authentication) |
| `event`          |                                                                            |
| `genre`          |                                                                            |
| `instrument`     |                                                                            |
| `label`          | `releases`                                                                 |
| `place`          |                                                                            |
| `recording`      | `artists`, `releases`, `release-groups`, `isrcs`, `url-rels`               |
| `release`        | `artists`, `collections`, `labels`, `recordings`, `release-groups`         |
| `release-group`  | `artists`, `releases`                                                      |
| `series`         |                                                                            | 
| `work`           |                                                                            | 
| `url`            |                                                                            |

### Arguments which affect subqueries

Some additional _include parameters_ are supported to specify how much of the data about the linked entities should be included:

| _include argument_ | Description                                                                                                                                                                                                           |
|--------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `discids`          | include discids for all media in the releases                                                                                                                                                                         |
| `media`            | include media for all releases, this includes the # of tracks on each medium and its format.                                                                                                                          |                             
| `isrcs`            | user-collections (includes private collections, requires authentication)include isrcs for all recordings                                                                                                              |
| `artist-credits`   | include artists credits for all releases and recordings                                                                                                                                                               |
| `various-artists`  | include only those releases where the artist appears on one of the tracks, but not in the artist credit for the release itself (this is only valid on entity `"artist"` and _include argument_ `"releases request"`). |

### Miscellaneous arguments

| _include argument_          | Description                                                                                                                            |
|-----------------------------|----------------------------------------------------------------------------------------------------------------------------------------|
| `aliases`                   | include artist, label, area or work aliases; treat these as a set, as they are not deliberately ordered                                |
| `annotation`                | include annotation                                                                                                                     |                             
| `tags`, `ratings`           | include tags and/or ratings for the entity                                                                                             |
| `user-tags`, `user-ratings` | same as above, but only return the tags and/or ratings submitted by the specified user                                                 |
| `genres`, `user-genres`     | include genres (tags in the [genres list](https://musicbrainz.org/genres)): either all or the ones submitted by the user, respectively |

### Relationships

You can request relationships with the appropriate includes:
- `area-rels`
- `artist-rels`
- `event-rels`
- `genre-rels`
- `instrument-rels`
- `label-rels`
- `place-rels`
- `recording-rels`
- `release-rels`
- `release-group-rels`
- `series-rels`
- `url-rels`
- `work-rels`

These will load relationships between the requested entity and the specific entity type. 
For example, if you request "work-rels" when looking up an artist, 
you'll get all the relationships between this artist and any works, 
and if you request "artist-rels" you'll get the relationships between this artist and any other artists. 
As such, keep in mind requesting "artist-rels" for an artist, "release-rels" for a release, etc. will not load all the relationships for the entity, just the ones to other entities of the same type.

In a release request, you might also be interested on relationships for the recordings linked to the release, or the release group linked to the release, or even for the works linked to those recordings that are linked to the release (for example, to find out who played guitar on a specific track, who wrote the lyrics for the song being performed, or whether the release group is part of a series). Similarly, for a recording request, you might want to get the relationships for any linked works. 
There are three additional includes for this:

- `recording-level-rels`
- `release-group-level-rels` (for releases only)
- `work-level-rels`

# Submitting data via XML POST

[Submitting data via XML POST](https://wiki.musicbrainz.org/Development/XML_Web_Service/Version_2#Submitting_data) may be done using personal MusicBrainz credentials. 

## Submit ISRC code using XML POST

Using the [XML ISRC submission](https://wiki.musicbrainz.org/Development/XML_Web_Service/Version_2#ISRC_submission) API.

```js
const mbid_Formidable = '16afa384-174e-435e-bfa3-5591accda31c';
const isrc_Formidable = 'BET671300161';

const xmlMetadata = new XmlMetadata();
const xmlRecording = xmlMetadata.pushRecording(mbid_Formidable);
xmlRecording.isrcList.pushIsrc(isrc_Formidable);
await mbApi.post('recording', xmlMetadata);
```    
    
# Migrating from website sessions

The website form methods `login()`, `logout()`, `editEntity()`, and `addIsrc()`
have been removed, together with the CSRF helpers and cookie store. This is a
breaking API change. The Node and default entrypoints now share the same stateless
web-service client.

The test server redirects website login and edit requests to MetaBrainz OAuth;
the old username/password form flow no longer establishes a session. Previously,
`editEntity()` could mistake a redirect to sign-in for a successful edit.

For ISRC submissions, use `XmlMetadata` with `post('recording', metadata)` as shown
above. XML web-service submissions support an OAuth `accessToken` or Digest
`botAccount` credentials and do not require `login()`.

The previously removed `addUrlToRecording()` and `addSpotifyIdToRecording()`
methods have no replacement in the public web-service API. Edit URL relationships
through the MusicBrainz website.

## Cover Art Archive API

This library also supports the [Cover Art Archive API](https://musicbrainz.org/doc/Cover_Art_Archive/API).

### Fetch Release Cover Art

#### Fetch available cover art information

`getReleaseCovers()` and `getReleaseGroupCovers()` resolve to `null` when the Cover Art Archive answers 404:
the MBID does not exist, or it has no cover art.
Other HTTP errors reject with a `CoverArtArchiveApiError`.
Only transient failures until the response arrives are retried: HTTP 429 and 503, and a connection that times out, is reset or finds the network unreachable.
A network failure rejects with the error that `fetch` gives: a transient one once the retries are used up, any other, such as a failed DNS lookup (`ENOTFOUND`), at once.
A failure while the response body is read is not retried: it rejects with the error that reading the body gives.

```js
import { CoverArtArchiveApi } from 'musicbrainz-api';

const coverArtArchiveApiClient = new CoverArtArchiveApi();

async function fetchCoverArt(releaseMbid, coverType = '') {
    const coverInfo = await coverArtArchiveApiClient.getReleaseCovers(releaseMbid);
    if (coverInfo === null) {
        console.log('No such release, or it has no cover art');
        return;
    }
    for(const image of coverInfo.images) {
        console.log(`Cover art front=${image.front} back=${image.back} url=${image.image}`);
    }
}

fetchCoverArt('976e0677-a480-4a5e-a177-6a86c1900bbf').catch(error => {
    console.error(`Failed to fetch cover art: ${error.message}`);
})
```

#### Fetch front or back cover for a release
```js
import { CoverArtArchiveApi } from 'musicbrainz-api';

const coverArtArchiveApiClient = new CoverArtArchiveApi();

async function fetchCoverArt(releaseMbid, coverType = '') {
    const coverInfo = await coverArtArchiveApiClient.getReleaseCover(releaseMbid, 'front');
    console.log(`Cover art url=${coverInfo.url}`);
}

fetchCoverArt('976e0677-a480-4a5e-a177-6a86c1900bbf').catch(error => {
    console.error(`Failed to fetch cover art: ${error.message}`);
})
```

### Release Group Cover Art
```js
import { CoverArtArchiveApi } from 'musicbrainz-api';

const coverArtArchiveApiClient = new CoverArtArchiveApi();

async function fetchCoverArt(releaseMbid, coverType = '') {
    const coverInfo = await coverArtArchiveApiClient.getReleaseGroupCovers(releaseMbid);
    if (coverInfo === null) {
        console.log('No such release group, or it has no cover art');
        return;
    }
    for(const image of coverInfo.images) {
        console.log(`Cover art front=${image.front} back=${image.back} url=${image.image}`);
    }
}

fetchCoverArt('976e0677-a480-4a5e-a177-6a86c1900bbf').catch(error => {
    console.error(`Failed to fetch cover art: ${error.message}`);
})
```

#### Fetch front or back cover for a release-group
```js
import { CoverArtArchiveApi } from 'musicbrainz-api';

const coverArtArchiveApiClient = new CoverArtArchiveApi();

async function fetchCoverArt(releaseMbid, coverType = '') {
    const coverInfo = await coverArtArchiveApiClient.getReleaseGroupCover(releaseMbid, 'front');
    console.log(`Cover art url=${coverInfo.url}`);
}

fetchCoverArt('976e0677-a480-4a5e-a177-6a86c1900bbf').catch(error => {
    console.error(`Failed to fetch cover art: ${error.message}`);
})
```

#### Fetch a cover thumbnail

Pass a `size` of `250`, `500` or `1200` pixels to get the URL of a thumbnail instead of the original image.
This works for `getReleaseCover()` and `getReleaseGroupCover()`, for the front and the back cover.

```js
import { CoverArtArchiveApi } from 'musicbrainz-api';

const coverArtArchiveApiClient = new CoverArtArchiveApi();

const coverInfo = await coverArtArchiveApiClient.getReleaseGroupCover('c8b19d4b-ccac-48e6-8848-4b9a0a4e24c0', 'front', { size: 1200 });
console.log(`Cover art thumbnail url=${coverInfo.url}`);
```

#### Pick the front image from the cover art information

`findFrontImage()` returns the image flagged as front, otherwise the first image with the type `Front`, or `undefined`,
also when the release or release group has no cover art.

```js
import { CoverArtArchiveApi, findFrontImage } from 'musicbrainz-api';

const coverArtArchiveApiClient = new CoverArtArchiveApi();

const coverInfo = await coverArtArchiveApiClient.getReleaseGroupCovers('c8b19d4b-ccac-48e6-8848-4b9a0a4e24c0');
const front = findFrontImage(coverInfo);
console.log(`Front cover url=${front?.thumbnails['1200'] ?? front?.image}`);
```
## Tag files from MusicBrainz

The subpath export `musicbrainz-api/tags` turns a recording lookup into tags, as [Picard](https://picard.musicbrainz.org/) writes them.
The tags use the common property names of [music-metadata](https://github.com/Borewit/music-metadata),
so the patch can be passed to its `updateFile()`, but neither package depends on the other.

```js
import { MusicBrainzApi } from 'musicbrainz-api';
import { RECORDING_TAG_INCLUDES, sortReleases, toTagPatch } from 'musicbrainz-api/tags';
import { updateFile } from 'music-metadata';

const mbApi = new MusicBrainzApi({ appName: 'my-app', appVersion: '0.1.0', appContactInfo: 'user@mail.org' });

const recording = await mbApi.lookup('recording', recordingId, RECORDING_TAG_INCLUDES);
const [release] = sortReleases(recording.releases ?? []);
const patch = toTagPatch(recording, { release: release?.id, acoustId });
await updateFile(path, patch);
```

`toTagPatch(recording, options)` gives:
- from the recording: `title`, `artist`, `artists`, `mbArtistId`, `genres`, `isrcs`, `mbRecordingId`, `mbWorkId`,
  and the credits `composers`, `lyricists`, `writers`, `conductors`, `arrangers`, `producers`, `engineers`, `mixers` and `remixers`;
- with `release`: `album`, `albumArtist`, `albumArtists`, `mbAlbumArtistId`, `mbReleaseId`, `mbReleaseGroupId`, `mbReleaseTrackId`,
  `track`, `disk`, `date`, `originalDate`, `originalYear`, `releaseCountry`, `releaseStatus`, `releaseType`, `barcode` and `media`,
  with the title and artist as credited on the release;
- with a release from a release lookup (with `recordings`, `artist-credits`, `release-groups`, `media` and `labels`): also `labels`, `catalogNumber` and the number of discs;
- with `acoustId`: `acoustId`.

A tag the lookup does not give is left out of the patch, so the file keeps it; a tag MusicBrainz gives without a value is `null`, so the file loses it.
Without a release, the release identifiers are `null`, as they may belong to the recording the file was tagged as before.
Credits and genres are left out when MusicBrainz has none, as they may have been entered by hand.

`formatArtistCredit()` joins an artist credit as the `artist` tag, for example `Simon & Garfunkel`.
`sortReleases()` and `compareReleases()` put official releases first, then albums, EPs and singles, then other types and compilations; then the earliest.

## CommonJS backward compatibility

I recommend CommonJS projects to consider upgrading their project to ECMAScript Module (ESM).
Please continue reading how to use **musicbrainz-api** in a CommonJS project.

Using Node.js ≥ 22, which is support loading ESM module via require, you can use:
```js
const { MusicBrainzApi } = require('musicbrainz-api');
```

Other CommonJS projects have to use [dynamic import](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Operators/import) to load the **musicbrainz-api** pure ESM module:
```js
async function run() {
  // Dynamically loads the ESM module in a CommonJS project  
  const { MusicBrainzApi } = await import('musicbrainz-api');
};

run();
```

This is known not to work in TypeScript CommonJS projects, as the TypeScript compiler, in my opinion,
incorrectly converts the [dynamic import](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Operators/import) 
to `require()`. To perform the dynamic import in TypeScript, you can use [load-esm](https://github.com/Borewit/load-esm):

```js
import {loadEsm} from 'load-esm';

async function run() {
    // Dynamically loads the ESM module in a TypeScript CommonJS project  
  const { MusicBrainzApi } = await loadEsm<typeof import('musicbrainz-api')>('musicbrainz-api');
};

run();
```

## Contributing

See [the contributing guide](CONTRIBUTING.md) for code style and development commands.

## Licence

This project is licensed under the [MIT License](LICENSE.txt). Feel free to use, modify, and distribute as needed.
