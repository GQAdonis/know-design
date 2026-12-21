// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_IPFS_RPC_URL } from '@open-design/contracts';

import { IpfsDeployFields, IpfsDeploymentDetails } from '../../src/components/IpfsDeployFields';
import { en } from '../../src/i18n/locales/en';
import type { WebDeployConfigResponse } from '../../src/providers/registry';

// Scenario IPFS-3 UI path (phase htmx-prototypes-and-ipfs-deploy), extended for
// URL-1 (UI part), BR-4 copy actions and ERR-3 UI (phase ipfs-deploy-ui-and-d008-gate).

const savedConfig: WebDeployConfigResponse = {
  providerId: 'ipfs-kubo',
  configured: true,
  tokenMask: '',
  teamId: '',
  teamSlug: '',
  rpcUrl: 'https://rpc.example/api/v0',
  username: 'kd-user',
  passwordMask: 'saved-ipfs-password',
  gatewayUrl: 'https://gw.example',
  ipnsDefault: false,
  target: 'production',
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('IpfsDeployFields', () => {
  it('imports from the shell via the daemon endpoint and reports the source', async () => {
    const fetchMock = vi.fn(async () => new Response(
      JSON.stringify({ source: 'login-shell', imported: ['IPFS_RPC_USER', 'IPFS_RPC_PASSWORD'], config: savedConfig }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);
    const onConfigChange = vi.fn();
    render(<IpfsDeployFields config={null} onConfigChange={onConfigChange} onError={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.ipfsImportFromShell'] }));

    await waitFor(() => expect(onConfigChange).toHaveBeenCalledWith(savedConfig));
    expect(fetchMock).toHaveBeenCalledWith('/api/deploy/config/import-env', expect.objectContaining({ method: 'POST' }));
    expect(screen.getByRole('status').textContent).toBe(en['fileViewer.ipfsImportedShell']);
  });

  it('shows the saved-password hint and never pre-fills the password', () => {
    render(<IpfsDeployFields config={savedConfig} onConfigChange={vi.fn()} onError={vi.fn()} />);
    const password = screen.getByPlaceholderText(en['fileViewer.ipfsPasswordReuseHint']) as HTMLInputElement;
    expect(password.type).toBe('password');
    expect(password.value).toBe('');
    expect((screen.getByDisplayValue('kd-user') as HTMLInputElement).value).toBe('kd-user');
  });

  it('saves without a password field when none was typed, so the stored one is kept', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(
      JSON.stringify(savedConfig),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);
    render(<IpfsDeployFields config={savedConfig} onConfigChange={vi.fn()} onError={vi.fn()} />);
    fireEvent.click(screen.getByLabelText(en['fileViewer.ipfsIpnsDefault']));
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.save'] }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const body = JSON.parse(String(fetchMock.mock.calls[0]![1]!.body));
    expect(body).toEqual({
      providerId: 'ipfs-kubo',
      rpcUrl: 'https://rpc.example/api/v0',
      username: 'kd-user',
      gatewayUrl: 'https://gw.example',
      ipnsDefault: true,
    });
  });

  it('URL-1: Reset to default restores DEFAULT_IPFS_RPC_URL and Save persists it via the PUT payload', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(
      JSON.stringify(savedConfig),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);
    const onSaved = vi.fn();
    render(<IpfsDeployFields config={savedConfig} onConfigChange={vi.fn()} onError={vi.fn()} onSaved={onSaved} />);
    const rpcUrl = screen.getByLabelText(en['fileViewer.ipfsRpcUrl']) as HTMLInputElement;
    expect(rpcUrl.value).toBe('https://rpc.example/api/v0');
    expect(rpcUrl.placeholder).toBe(DEFAULT_IPFS_RPC_URL);
    const reset = screen.getByRole('button', { name: en['fileViewer.ipfsRpcUrlReset'] });
    fireEvent.click(reset);
    expect(rpcUrl.value).toBe(DEFAULT_IPFS_RPC_URL);
    expect(reset).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.save'] }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/deploy/config');
    expect(init!.method).toBe('PUT');
    expect(JSON.parse(String(init!.body)).rpcUrl).toBe(DEFAULT_IPFS_RPC_URL);
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(savedConfig));
  });

  it('URL-1: an edited RPC URL is sent as typed in the PUT payload', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(
      JSON.stringify(savedConfig),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);
    render(<IpfsDeployFields config={savedConfig} onConfigChange={vi.fn()} onError={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(en['fileViewer.ipfsRpcUrl']), { target: { value: 'https://node.example/' } });
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.save'] }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)).rpcUrl).toBe('https://node.example/');
  });

  it('localizes a sign-in-required refusal of a settings save (BR-10)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ error: { code: 'IPFS_DEPLOY_SIGN_IN_REQUIRED', message: 'raw' } }),
      { status: 403, headers: { 'content-type': 'application/json' } },
    )));
    const onError = vi.fn();
    render(<IpfsDeployFields config={savedConfig} onConfigChange={vi.fn()} onError={onError} />);
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.save'] }));
    await waitFor(() => expect(onError).toHaveBeenLastCalledWith(en['fileViewer.ipfsSignInRequired']));
  });

  it('surfaces import failures through onError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ error: { code: 'IPFS_ENV_NOT_FOUND', message: 'not found in your login shell' } }),
      { status: 400, headers: { 'content-type': 'application/json' } },
    )));
    const onError = vi.fn();
    render(<IpfsDeployFields config={null} onConfigChange={vi.fn()} onError={onError} />);
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.ipfsImportFromShell'] }));
    await waitFor(() => expect(onError).toHaveBeenLastCalledWith('not found in your login shell'));
  });
});

function ipfsResult(overrides: { ipnsUrl?: string; ipnsError?: string } = {}) {
  const ipnsUrl = 'ipnsUrl' in overrides ? overrides.ipnsUrl : 'https://gw.example/ipns/k51x/';
  return {
    id: 'd1', projectId: 'p1', fileName: 'index.html', providerId: 'ipfs-kubo' as const, url: 'https://gw.example/ipfs/bafyroot/',
    deploymentCount: 1, target: 'production' as const, status: 'ready' as const, createdAt: 1, updatedAt: 2,
    ipfs: {
      cid: 'bafyroot',
      gatewayUrl: 'https://gw.example/ipfs/bafyroot/',
      ipnsKey: 'kd-p1',
      ...(ipnsUrl ? { ipnsUrl, ipnsName: 'k51x' } : {}),
      ...(overrides.ipnsError ? { ipnsError: overrides.ipnsError } : {}),
    },
  };
}

describe('IpfsDeploymentDetails', () => {
  it('renders the CID, gateway link and IPNS link', () => {
    render(
      <IpfsDeploymentDetails
        deployment={{
          id: 'd1', projectId: 'p1', fileName: 'index.html', providerId: 'ipfs-kubo', url: 'https://gw.example/ipfs/bafy/',
          deploymentCount: 1, target: 'production', status: 'ready', createdAt: 1, updatedAt: 2,
          ipfs: { cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/', ipnsUrl: 'https://gw.example/ipns/k51x/' },
        }}
      />,
    );
    expect(screen.getByText('bafyroot')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'https://gw.example/ipns/k51x/' }).getAttribute('href')).toBe('https://gw.example/ipns/k51x/');
    expect(screen.getByRole('link', { name: 'https://gw.example/ipfs/bafyroot/' }).getAttribute('href')).toBe('https://gw.example/ipfs/bafyroot/');
    expect(screen.getByRole('heading', { name: en['fileViewer.ipfsResultTitle'] })).toBeTruthy();
  });

  it('copies the exact CID, gateway URL and IPNS URL and announces "Copied"', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<IpfsDeploymentDetails deployment={ipfsResult()} />);
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.ipfsCopyCid'] }));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith('bafyroot'));
    expect(screen.getByRole('status').textContent).toBe(en['fileViewer.copied']);
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.ipfsCopyGateway'] }));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith('https://gw.example/ipfs/bafyroot/'));
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.ipfsCopyIpns'] }));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith('https://gw.example/ipns/k51x/'));
    expect(writeText).toHaveBeenCalledTimes(3);
  });

  it('ERR-3 UI: an IPNS failure shows the CID plus a warning and Retry IPNS', () => {
    const onRetryIpns = vi.fn();
    render(
      <IpfsDeploymentDetails
        deployment={ipfsResult({ ipnsUrl: undefined, ipnsError: 'publish failed' })}
        onRetryIpns={onRetryIpns}
      />,
    );
    expect(screen.getByText('bafyroot')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain(en['fileViewer.ipfsIpnsWarning']);
    expect(screen.queryByText('publish failed')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.ipfsRetryIpns'] }));
    expect(onRetryIpns).toHaveBeenCalledTimes(1);
  });

  it('shows no IPNS warning when the publish succeeded', () => {
    render(<IpfsDeploymentDetails deployment={ipfsResult()} onRetryIpns={vi.fn()} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: en['fileViewer.ipfsRetryIpns'] })).toBeNull();
  });

  it('renders nothing for non-IPFS deployments', () => {
    const { container } = render(<IpfsDeploymentDetails deployment={null} />);
    expect(container.textContent).toBe('');
  });
});
