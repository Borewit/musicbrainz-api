/* eslint-disable-next-line */
import { HttpClient } from './http-client.js';

export type CovertType =
  | 'Front'
  | 'Back'
  | 'Booklet'
  | 'Medium'
  | 'Obi'
  | 'Spine'
  | 'Track'
  | 'Tray'
  | 'Sticker'
  | 'Poster'
  | 'Liner'
  | 'Watermark'
  | 'Raw/Unedited'
  | 'Matrix/Runout'
  | 'Top'
  | 'Bottom'
  | 'Other';

export interface IImage {
  types: CovertType[];
  front: boolean;
  back: boolean;
  edit: number;
  image: string;
  comment: string;
  approved: boolean;
  id: string;
  thumbnails: {
    large: string;
    small: string;
    '250': string;
    '500'?: string;
    '1200'?: string;
  };
}

export type CoverType = 'front' | 'back';

export interface ICoversInfo {
  images: IImage[];
  release: string;
}

export interface ICoverInfo {
  url: string | null;
}

export class CoverArtArchiveApiError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly body?: unknown;
  public readonly url?: string;

  constructor(message: string, options: { status: number; statusText: string; body?: unknown; url?: string }) {
    super(message);
    this.name = 'CoverArtArchiveApiError';
    this.status = options.status;
    this.statusText = options.statusText;
    this.body = options.body;
    this.url = options.url;
  }
}

export class CoverArtArchiveApi {
  private static readonly retryLimit = 3;

  private httpClient = new HttpClient({
    baseUrl: 'https://coverartarchive.org',
    userAgent: 'Node.js musicbrains-api',
    timeout: 2000,
    followRedirects: false
  });

  /**
   * @returns null for HTTP 404: no release or release group with this MBID, or one without cover art.
   */
  private async getJson(path: string): Promise<unknown> {
    const response = await this.httpClient.get(path, {
      headers: {
        Accept: 'application/json'
      },
      retryLimit: CoverArtArchiveApi.retryLimit
    });

    const contentType = response.headers.get('Content-Type');
    const mediaType = contentType?.toLowerCase().split(';', 1)[0].trim();
    const isJson = mediaType === 'application/json' || mediaType?.endsWith('+json') === true;

    if (response.status === 404) {
      await response.body?.cancel();
      return null;
    }

    const body = await response.text();
    let json: unknown;
    if (isJson) {
      try {
        json = JSON.parse(body);
      } catch {
        if (response.ok) {
          throw new CoverArtArchiveApiError(`Cover Art Archive returned invalid JSON (${response.status})`, {
            status: response.status,
            statusText: response.statusText,
            body,
            url: response.url
          });
        }
      }
    }

    if (!response.ok) {
      const apiError = json as { error?: unknown } | undefined;
      const detail = typeof apiError?.error === 'string' ? apiError.error : response.statusText;
      const suffix = detail ? `: ${detail}` : '';
      throw new CoverArtArchiveApiError(`Cover Art Archive request failed (${response.status})${suffix}`, {
        status: response.status,
        statusText: response.statusText,
        body: json ?? body,
        url: response.url
      });
    }

    if (!isJson) {
      const receivedType = contentType ? `"${contentType}"` : 'no Content-Type';
      throw new CoverArtArchiveApiError(
        `Cover Art Archive returned ${receivedType} instead of JSON (${response.status})`,
        { status: response.status, statusText: response.statusText, body, url: response.url }
      );
    }

    return json;
  }

  private async getCoverRedirect(path: string): Promise<string | null> {
    const response = await this.httpClient.get(path, {
      followRedirects: false,
      retryLimit: CoverArtArchiveApi.retryLimit
    });
    switch (response.status) {
      case 307:
        return response.headers.get('LOCATION') as string;
      case 400:
        throw new Error('Invalid UUID');
      case 404:
        // No release with this MBID
        return null;
      case 405:
        throw new Error('Invalid HTTP method');
      case 503:
        throw new CoverArtArchiveApiError('Cover Art Archive request failed (503): Service Unavailable', {
          status: response.status,
          statusText: response.statusText,
          body: await response.text(),
          url: response.url
        });
      default:
        throw new Error(`Unexpected HTTP-status response: ${response.status}`);
    }
  }

  /**
   * Fetch release
   * @releaseId Release MBID
   * @param releaseId MusicBrainz Release MBID
   * @returns null when there is no such MBID, or it has no cover art
   */
  public getReleaseCovers(releaseId: string): Promise<ICoversInfo | null> {
    return this.getCovers(releaseId, 'release');
  }

  /**
   * Fetch release-group
   * @releaseGroupId Release-group MBID
   * @param releaseGroupId MusicBrainz Release Group MBID
   * @returns null when there is no such MBID, or it has no cover art
   */
  public getReleaseGroupCovers(releaseGroupId: string): Promise<ICoversInfo | null> {
    return this.getCovers(releaseGroupId, 'release-group');
  }

  /**
   * Fetch release cover
   * @releaseId Release MBID
   * @param releaseId MusicBrainz Release MBID
   * @param coverType Front or back cover
   */
  public getReleaseCover(releaseId: string, coverType: CoverType): Promise<ICoverInfo> {
    return this.getCover(releaseId, 'release', coverType);
  }

  /**
   * Fetch release-group cover
   * @releaseId Release-group MBID
   * @param releaseGroupId MusicBrainz Release-group MBID
   * @param coverType Front or back cover
   */
  public getReleaseGroupCover(releaseGroupId: string, coverType: CoverType): Promise<ICoverInfo> {
    return this.getCover(releaseGroupId, 'release-group', coverType);
  }

  private static makePath(
    releaseId: string,
    releaseType: 'release' | 'release-group' = 'release',
    coverType?: CoverType
  ): string {
    const path = [releaseType, releaseId];
    if (coverType) {
      path.push(coverType);
    }
    return `/${path.join('/')}`;
  }

  /**
   * Fetch covers
   * @releaseId MBID
   * @param releaseId MusicBrainz Release Group MBID
   * @param releaseType Fetch covers for specific release or release-group
   * @param coverType Cover type
   */
  private async getCovers(
    releaseId: string,
    releaseType: 'release' | 'release-group' = 'release'
  ): Promise<ICoversInfo | null> {
    const info = (await this.getJson(CoverArtArchiveApi.makePath(releaseId, releaseType))) as ICoversInfo | null;
    if (info === null) {
      return null;
    }
    // Hack to correct http addresses into https
    if (info.release?.startsWith('http:')) {
      info.release = `https${info.release.substring(4)}`;
    }
    return info;
  }

  /**
   * Fetch covers
   * @releaseId MBID
   * @param releaseId MusicBrainz Release Group MBID
   * @param releaseType Fetch covers for specific release or release-group
   * @param coverType Cover type
   */
  private async getCover(
    releaseId: string,
    releaseType: 'release' | 'release-group' = 'release',
    coverType?: CoverType
  ): Promise<ICoverInfo> {
    const url = await this.getCoverRedirect(CoverArtArchiveApi.makePath(releaseId, releaseType, coverType));
    return { url: url };
  }
}
