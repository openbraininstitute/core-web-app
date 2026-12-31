import isNil from 'es-toolkit/compat/isNil';
import omitBy from 'es-toolkit/compat/omitBy';

import {
  CacheState,
  checkCache,
  scheduleRevalidation,
  shouldUseCache,
  storeInCache,
} from '@/api/cache-storage';
import { parseApiError } from '@/api/utils';
import { getSession } from '@/auth-fetch';
import { INTERNAL_QUERY_CACHE_PREFIX } from '@/constants';
import { compactRecord } from '@/utils/dictionary';
import { log } from '@/utils/logger';

import type { CacheConfiguration } from '@/api/cache-storage';

type RequestOptions = {
  headers?: Record<string, string | undefined>;
  queryParams?: Record<
    string,
    | string
    | number
    | ReadonlyArray<string>
    | ReadonlyArray<number>
    | null
    | undefined
    | boolean
    | Date
    | ReadonlyArray<string | null>
  >;
  body?: any;
  signal?: AbortSignal;
  cache?: RequestCache;
  next?: NextFetchRequestConfig;
};

type ApiClientOptions = {
  rootUri: string;
  token?: string;
};

class ApiClient {
  private _rootUrl: string;

  private _token?: string;

  constructor({ rootUri: rootUrl, token }: ApiClientOptions) {
    this._rootUrl = rootUrl;
    this._token = token;
  }

  private async decodeResponse<T>(response: Response, asRawResponse?: boolean): Promise<T> {
    if (asRawResponse) {
      return response as unknown as T;
    }
    const contentType = response.headers.get('Content-Type') || '';
    if (
      contentType.includes('application/json') ||
      contentType.includes('application/problem+json')
    ) {
      return response.json();
    }
    if (contentType.includes('text')) {
      return (await response.text()) as unknown as T;
    }
    if (contentType.includes('application/octet-stream')) {
      return (await response.blob()) as unknown as T;
    }
    return (await response.arrayBuffer()) as unknown as T;
  }

  private async executeNetworkRequest(
    method: string,
    urlString: string,
    options: RequestOptions
  ): Promise<Response> {
    const request = new Request(urlString, {
      method,
      headers: compactRecord({
        ...(this._token ? { Authorization: `Bearer ${this._token}` } : {}),
        ...options.headers,
      }),
      body: (() => {
        if (!options.body) {
          return undefined;
        }
        if (
          options.body instanceof FormData ||
          options.body instanceof Blob ||
          options.body instanceof ArrayBuffer ||
          ArrayBuffer.isView(options.body)
        ) {
          return options.body as BodyInit;
        }
        return JSON.stringify(options.body);
      })(),
      signal: options.signal,
      cache: options.cache,
      next: options.next,
    });

    return fetch(request);
  }

  /**
   * makes an http request with optional caching.
   *
   * @template T
   * @param {string} method - http method (GET, POST, etc.)
   * @param {string} endpoint -  endpoint to send the request to
   * @param {RequestOptions} [options] - options for the request
   * @param {{ cache?: CacheConfiguration; asRawResponse?: boolean }} [config] - cache options, and whether to return the response undecoded
   * @returns {Promise<T>} a promise that resolves to the response data
   */
  private async _request<T>(
    method: string,
    endpoint: string,
    options: RequestOptions = {},
    config: { cache?: CacheConfiguration; asRawResponse?: boolean } = {}
  ): Promise<T> {
    const url = new URL(`${this._rootUrl}${endpoint}`);

    Object.entries(omitBy(options.queryParams, isNil) || {}).forEach(([key, value]) => {
      // cache-key-only params are used for the React Query key, never sent to the backend
      if (key.startsWith(INTERNAL_QUERY_CACHE_PREFIX)) return;
      if (Array.isArray(value)) {
        value.forEach((v) => void url.searchParams.append(`${key}`, `${v}`));
      } else {
        url.searchParams.append(key, String(value));
      }
    });

    const urlString = url.toString();

    const requestCacheConfig = config.cache;
    const useCache =
      method.toLowerCase() === 'get' &&
      shouldUseCache(urlString, requestCacheConfig) &&
      !config.asRawResponse;

    if (useCache && requestCacheConfig) {
      const { state, response: cachedResponse } = await checkCache(urlString, requestCacheConfig);

      if (cachedResponse && (state === CacheState.Fresh || state === CacheState.Stale)) {
        log('debug', `[cached:${state}] ${urlString}`);
        if (state === CacheState.Stale) {
          scheduleRevalidation(urlString, requestCacheConfig, () =>
            this.executeNetworkRequest(method, urlString, options)
          );
        }
        return this.decodeResponse<T>(cachedResponse, config.asRawResponse);
      }

      if (cachedResponse) {
        log('log', `Cache expired for ${urlString}, fetching fresh data`);
      }
    }

    const response = await this.executeNetworkRequest(method, urlString, options);

    if (useCache && response.ok && requestCacheConfig) {
      await storeInCache(urlString, response, requestCacheConfig);
    }

    const responseData = await this.decodeResponse<T>(response, config.asRawResponse);

    if (!response.ok) {
      log('error', 'Request failed', {
        url: urlString,
        status: response.status,
        message: (responseData as any).message || `Request failed with status ${response.status}`,
        data: responseData,
      });
      throw await parseApiError(urlString, response.status, responseData);
    }

    return responseData;
  }

  get<T>(
    endpoint: string,
    options?: RequestOptions,
    config?: { cache?: CacheConfiguration; asRawResponse?: boolean }
  ) {
    return this._request<T>('get', endpoint, options, config);
  }

  post<T>(endpoint: string, options?: RequestOptions, config?: { asRawResponse?: boolean }) {
    return this._request<T>('post', endpoint, options, config);
  }

  put<T>(endpoint: string, options?: RequestOptions) {
    return this._request<T>('put', endpoint, options);
  }

  patch<T>(endpoint: string, options?: RequestOptions) {
    return this._request<T>('PATCH', endpoint, options);
  }

  delete<T>(endpoint: string, options?: RequestOptions) {
    return this._request<T>('delete', endpoint, options);
  }
}

/**
 * creates an authenticated API client.
 *
 * @param {string} rootUri - the root url for the api client
 * @returns {Promise<ApiClient>} a promise that resolves to an instance of ApiClient
 */
export async function authApiClient(rootUri: string) {
  const session = await getSession();

  return new ApiClient({
    rootUri,
    token: session?.accessToken,
  });
}
