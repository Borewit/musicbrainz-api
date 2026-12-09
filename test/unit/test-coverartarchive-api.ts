import { assert } from 'chai';
import sinon from 'sinon';
import {
  CoverArtArchiveApi,
  CoverArtArchiveApiError,
  type CoverSize,
  findFrontImage,
  type IImage
} from '../../lib/coverartarchive-api.js';
import { HttpClient } from '../../lib/http-client.js';

const releaseGroupId = 'c8b19d4b-ccac-48e6-8848-4b9a0a4e24c0';

describe('CoverArtArchiveApi response handling', () => {
  let fetchStub: sinon.SinonStub;

  beforeEach(() => {
    fetchStub = sinon.stub(globalThis, 'fetch');
    sinon.stub(HttpClient.prototype as unknown as { _delay(ms: number): Promise<void> }, '_delay').resolves();
  });

  afterEach(() => {
    sinon.restore();
  });

  for (const status of [429, 503]) {
    it(`retries HTTP ${status} before returning a cover redirect`, async () => {
      const imageUrl = 'https://example.test/cover.jpg';
      fetchStub.onFirstCall().resolves(new Response('Unavailable', { status }));
      fetchStub.onSecondCall().resolves(
        new Response(null, {
          status: 307,
          headers: { Location: imageUrl }
        })
      );

      const cover = await new CoverArtArchiveApi().getReleaseGroupCover(releaseGroupId, 'front');

      assert.deepEqual(cover, { url: imageUrl });
      assert.strictEqual(fetchStub.callCount, 2);
      assert.strictEqual(fetchStub.secondCall.args[1].redirect, 'manual');
    });
  }

  it('reports exhausted service-unavailable retries instead of missing artwork', async () => {
    fetchStub.callsFake(
      async () =>
        new Response('Unavailable', {
          status: 503,
          statusText: 'Service Unavailable'
        })
    );

    let caughtError: unknown;
    try {
      await new CoverArtArchiveApi().getReleaseGroupCover(releaseGroupId, 'front');
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, CoverArtArchiveApiError);
    assert.strictEqual((caughtError as CoverArtArchiveApiError).status, 503);
    assert.strictEqual((caughtError as CoverArtArchiveApiError).body, 'Unavailable');
    assert.strictEqual(fetchStub.callCount, 3);
  });

  it('returns missing artwork for a cover redirect HTTP 404', async () => {
    fetchStub.resolves(new Response(null, { status: 404 }));

    const cover = await new CoverArtArchiveApi().getReleaseGroupCover(releaseGroupId, 'front');

    assert.deepEqual(cover, { url: null });
    assert.strictEqual(fetchStub.callCount, 1);
  });

  it('retries mixed connection timeouts and unreachable networks for cover metadata', async () => {
    fetchStub.onFirstCall().rejects(
      Object.assign(new TypeError('fetch failed'), {
        cause: { code: 'ETIMEDOUT', errors: [{ code: 'ETIMEDOUT' }, { code: 'ENETUNREACH' }] }
      })
    );
    fetchStub.onSecondCall().resolves(
      new Response(JSON.stringify({ images: [], release: 'https://example.test/release' }), {
        headers: { 'Content-Type': 'application/json' }
      })
    );

    const covers = await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId);

    assert.deepEqual(covers, { images: [], release: 'https://example.test/release' });
    assert.strictEqual(fetchStub.callCount, 2);
  });

  it('retries a transient HTML service-unavailable response', async () => {
    fetchStub.onFirstCall().resolves(
      new Response('<html>Unavailable</html>', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/html' }
      })
    );
    fetchStub.onSecondCall().resolves(
      new Response(JSON.stringify({ images: [], release: 'https://example.test/release' }), {
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      })
    );

    const covers = await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId);

    assert.deepEqual(covers, { images: [], release: 'https://example.test/release' });
    assert.strictEqual(fetchStub.callCount, 2);
  });

  it('reports a final HTML error response without leaking a JSON syntax error', async () => {
    fetchStub.callsFake(
      async () =>
        new Response('<html>Unavailable</html>', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/html' }
        })
    );

    let caughtError: unknown;
    try {
      await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId);
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, CoverArtArchiveApiError);
    assert.strictEqual((caughtError as CoverArtArchiveApiError).status, 503);
    assert.strictEqual(
      (caughtError as CoverArtArchiveApiError).message,
      'Cover Art Archive request failed (503): Service Unavailable'
    );
    assert.strictEqual(fetchStub.callCount, 3);
  });

  it('reports an unexpected successful HTML response', async () => {
    fetchStub.resolves(
      new Response('<html>Unexpected</html>', {
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      })
    );

    let caughtError: unknown;
    try {
      await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId);
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, CoverArtArchiveApiError);
    assert.strictEqual(
      (caughtError as CoverArtArchiveApiError).message,
      'Cover Art Archive returned "text/html; charset=utf-8" instead of JSON (200)'
    );
  });

  it('reports malformed JSON in a successful response', async () => {
    fetchStub.resolves(
      new Response('{"images":', {
        headers: { 'Content-Type': 'application/json' }
      })
    );

    let caughtError: unknown;
    try {
      await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId);
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, CoverArtArchiveApiError);
    assert.strictEqual((caughtError as CoverArtArchiveApiError).status, 200);
    assert.strictEqual((caughtError as CoverArtArchiveApiError).body, '{"images":');
    assert.strictEqual(
      (caughtError as CoverArtArchiveApiError).message,
      'Cover Art Archive returned invalid JSON (200)'
    );
  });

  it('reports malformed JSON errors without an empty detail suffix', async () => {
    fetchStub.resolves(
      new Response('{"error":', {
        status: 400,
        statusText: '',
        headers: { 'Content-Type': 'application/json' }
      })
    );

    let caughtError: unknown;
    try {
      await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId);
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, CoverArtArchiveApiError);
    assert.strictEqual((caughtError as CoverArtArchiveApiError).status, 400);
    assert.strictEqual((caughtError as CoverArtArchiveApiError).body, '{"error":');
    assert.strictEqual((caughtError as CoverArtArchiveApiError).message, 'Cover Art Archive request failed (400)');
  });

  it('includes an API-provided JSON error detail', async () => {
    fetchStub.resolves(
      new Response(JSON.stringify({ error: 'Invalid request' }), {
        status: 400,
        statusText: 'Bad Request',
        headers: { 'Content-Type': 'application/json' }
      })
    );

    let caughtError: unknown;
    try {
      await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId);
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, CoverArtArchiveApiError);
    assert.deepEqual((caughtError as CoverArtArchiveApiError).body, { error: 'Invalid request' });
    assert.strictEqual(
      (caughtError as CoverArtArchiveApiError).message,
      'Cover Art Archive request failed (400): Invalid request'
    );
  });

  it('reports a successful response without a Content-Type header', async () => {
    fetchStub.resolves(new Response(new TextEncoder().encode('{}')));

    let caughtError: unknown;
    try {
      await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId);
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, CoverArtArchiveApiError);
    assert.strictEqual(
      (caughtError as CoverArtArchiveApiError).message,
      'Cover Art Archive returned no Content-Type instead of JSON (200)'
    );
  });

  for (const [description, body, contentType] of [
    ['an HTML', '<html>Not found</html>', 'text/html'],
    ['a JSON', JSON.stringify({ error: 'Not Found' }), 'application/json'],
    ['an empty', null, undefined]
  ] as const) {
    it(`returns null for ${description} 404 response, without retrying`, async () => {
      const headers: Record<string, string> = contentType ? { 'Content-Type': contentType } : {};
      fetchStub.callsFake(async () => new Response(body, { status: 404, headers }));

      assert.isNull(await new CoverArtArchiveApi().getReleaseGroupCovers(releaseGroupId));
      assert.isNull(await new CoverArtArchiveApi().getReleaseCovers('release-id'));
      assert.strictEqual(fetchStub.callCount, 2);
    });
  }
});

describe('Cover Art Archive public endpoints', () => {
  afterEach(() => sinon.restore());

  it('normalizes the MusicBrainz release URL in cover metadata', async () => {
    const fetchStub = sinon.stub(globalThis, 'fetch').resolves(
      new Response(
        JSON.stringify({
          images: [],
          release: 'http://musicbrainz.org/release/release-id'
        }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    );
    const result = await new CoverArtArchiveApi().getReleaseCovers('release-id');
    assert.deepEqual(result, { images: [], release: 'https://musicbrainz.org/release/release-id' });
    assert.strictEqual(new URL(String(fetchStub.firstCall.args[0])).pathname, '/release/release-id');
    assert.strictEqual(new Headers(fetchStub.firstCall.args[1]?.headers).get('Accept'), 'application/json');
  });

  it('returns the requested release cover redirect without following it', async () => {
    const fetchStub = sinon.stub(globalThis, 'fetch').resolves(
      new Response('', {
        status: 307,
        headers: { Location: 'https://example.test/back.jpg' }
      })
    );
    assert.deepEqual(await new CoverArtArchiveApi().getReleaseCover('release-id', 'back'), {
      url: 'https://example.test/back.jpg'
    });
    assert.strictEqual(new URL(String(fetchStub.firstCall.args[0])).pathname, '/release/release-id/back');
    assert.strictEqual(fetchStub.firstCall.args[1]?.redirect, 'manual');
  });

  for (const size of [250, 500, 1200] as const) {
    it(`requests the ${size} pixel thumbnail of a release-group cover`, async () => {
      const fetchStub = sinon.stub(globalThis, 'fetch').resolves(
        new Response('', {
          status: 307,
          headers: { Location: `https://example.test/front-${size}.jpg` }
        })
      );
      assert.deepEqual(await new CoverArtArchiveApi().getReleaseGroupCover('rg-id', 'front', { size }), {
        url: `https://example.test/front-${size}.jpg`
      });
      assert.strictEqual(new URL(String(fetchStub.firstCall.args[0])).pathname, `/release-group/rg-id/front-${size}`);
    });
  }

  it('requests the thumbnail of a release back cover', async () => {
    const fetchStub = sinon
      .stub(globalThis, 'fetch')
      .resolves(new Response('', { status: 307, headers: { Location: 'https://example.test/back-500.jpg' } }));
    await new CoverArtArchiveApi().getReleaseCover('release-id', 'back', { size: 500 });
    assert.strictEqual(new URL(String(fetchStub.firstCall.args[0])).pathname, '/release/release-id/back-500');
  });

  it('rejects an unsupported cover size without a request', async () => {
    const fetchStub = sinon.stub(globalThis, 'fetch');
    const error = await new CoverArtArchiveApi()
      .getReleaseCover('release-id', 'front', { size: 300 as CoverSize })
      .then(
        () => undefined,
        error => error
      );
    assert.instanceOf(error, RangeError);
    assert.strictEqual(error.message, 'Unsupported cover size: 300; use one of 250, 500, 1200');
    assert.strictEqual(fetchStub.callCount, 0);
  });

  for (const [status, message] of [
    [400, 'Invalid UUID'],
    [405, 'Invalid HTTP method'],
    [500, 'Unexpected HTTP-status response: 500']
  ] as const) {
    it(`reports cover redirect HTTP ${status}`, async () => {
      sinon.stub(globalThis, 'fetch').resolves(new Response('', { status }));
      const error = await new CoverArtArchiveApi().getReleaseCover('release-id', 'front').then(
        () => undefined,
        error => error
      );
      assert.strictEqual(error.message, message);
    });
  }
});

describe('findFrontImage', () => {
  function image(id: string, front: boolean, types: IImage['types']): IImage {
    return {
      id,
      front,
      back: false,
      types,
      edit: 1,
      image: `https://example.test/${id}.jpg`,
      comment: '',
      approved: true,
      thumbnails: { large: '', small: '', '250': '' }
    };
  }

  it('prefers the image flagged as front', () => {
    const images = [image('a', false, ['Front']), image('b', true, ['Front'])];
    assert.strictEqual(findFrontImage({ images, release: '' })?.id, 'b');
  });

  it('falls back to the first image with the Front type', () => {
    const images = [image('a', false, ['Back']), image('b', false, ['Booklet', 'Front']), image('c', false, ['Front'])];
    assert.strictEqual(findFrontImage({ images, release: '' })?.id, 'b');
  });

  it('returns undefined for a not-found result', async () => {
    const fetchStub = sinon.stub(globalThis, 'fetch');
    fetchStub.onFirstCall().resolves(
      new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    fetchStub.onSecondCall().resolves(new Response('<html>Not found</html>', { status: 404 }));
    const api = new CoverArtArchiveApi();
    try {
      assert.isUndefined(findFrontImage(await api.getReleaseGroupCovers(releaseGroupId)));
      assert.isUndefined(findFrontImage(await api.getReleaseGroupCovers(releaseGroupId)));
    } finally {
      sinon.restore();
    }
    assert.isUndefined(findFrontImage(null));
    assert.isUndefined(findFrontImage(undefined));
  });

  it('returns undefined without a front image', () => {
    assert.isUndefined(findFrontImage({ images: [image('a', false, ['Back'])], release: '' }));
    assert.isUndefined(findFrontImage({ images: [], release: '' }));
  });
});
