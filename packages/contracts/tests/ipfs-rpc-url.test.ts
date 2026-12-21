import { describe, expect, it } from 'vitest';

import { DEFAULT_IPFS_RPC_URL, ipfsRpcApiBase } from '../src/api/ipfs-deploy';
import { API_ERROR_CODES, type ApiErrorCode } from '../src/errors';

// Scenario URL-1 (BR-2b): configurable RPC URL with a bare-host default.

describe('ipfsRpcApiBase', () => {
  it('defaults to the bare operator host', () => {
    expect(DEFAULT_IPFS_RPC_URL).toBe('https://rpc.prometheusags.ai');
    expect(ipfsRpcApiBase(DEFAULT_IPFS_RPC_URL)).toBe('https://rpc.prometheusags.ai/api/v0');
  });

  it.each([
    ['https://node.example', 'https://node.example/api/v0'],
    ['https://node.example/', 'https://node.example/api/v0'],
    ['http://127.0.0.1:5001', 'http://127.0.0.1:5001/api/v0'],
    ['  https://node.example/  ', 'https://node.example/api/v0'],
    ['https://node.example/?x=1', 'https://node.example/api/v0'],
  ])('appends /api/v0 to a URL without a path: %s', (input, expected) => {
    expect(ipfsRpcApiBase(input)).toBe(expected);
  });

  it.each([
    ['https://rpc.prometheusags.ai/api/v0', 'https://rpc.prometheusags.ai/api/v0'],
    ['https://rpc.prometheusags.ai/api/v0/', 'https://rpc.prometheusags.ai/api/v0'],
    ['https://node.example/custom/api/v0', 'https://node.example/custom/api/v0'],
    ['https://node.example/kubo', 'https://node.example/kubo'],
  ])('uses an explicit path as given: %s', (input, expected) => {
    expect(ipfsRpcApiBase(input)).toBe(expected);
  });

  it('does not validate: a non-URL string is returned trimmed', () => {
    expect(ipfsRpcApiBase(' not a url/ ')).toBe('not a url');
  });
});

describe('IPFS deploy error codes', () => {
  it('registers every IPFS code in API_ERROR_CODES', () => {
    const codes: ApiErrorCode[] = [
      'IPFS_AUTH_FAILED',
      'IPFS_RPC_URL_INVALID',
      'IPFS_UNREACHABLE',
      'IPFS_PIN_FAILED',
      'IPFS_DEPLOY_SIGN_IN_REQUIRED',
    ];
    expect(API_ERROR_CODES).toEqual(expect.arrayContaining(codes));
  });
});
