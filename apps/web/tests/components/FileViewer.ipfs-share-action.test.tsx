// @vitest-environment jsdom

// SPEC ipfs-share-ui — scenarios SHARE-1 (BR-1), ERR-1/2/3 UI part (BR-4..BR-7, BR-10),
// BR-2 (settings first / confirmation with "Edit settings"), BR-3 (progress) and UX-1 focus rules.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { FileViewer } from '../../src/components/FileViewer';
import { IpfsShareAction } from '../../src/components/share/IpfsShareAction';
import { en } from '../../src/i18n/locales/en';
import type { ProjectFile } from '../../src/types';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const fill = (template: string, vars: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, name: string) => vars[name] ?? '');

function htmlFile(): ProjectFile {
  return {
    name: 'index.html', path: 'index.html', type: 'file', size: 1024, mtime: 1710000000,
    kind: 'html', mime: 'text/html',
    artifactManifest: { version: 1, kind: 'html', title: 'Page', entry: 'index.html', renderer: 'html', exports: ['html'] },
  };
}

function imageFile(): ProjectFile {
  return { name: 'asset.png', path: 'asset.png', type: 'file', size: 1024, mtime: 1710000000, kind: 'image', mime: 'image/png' };
}

const savedConfig = {
  providerId: 'ipfs-kubo', configured: true, tokenMask: '', teamId: '', teamSlug: '',
  rpcUrl: 'https://rpc.example/api/v0', username: 'kd-user', passwordMask: 'saved-ipfs-password',
  gatewayUrl: 'https://gw.example', ipnsDefault: false, target: 'production',
};
const emptyConfig = { ...savedConfig, configured: false, username: '', passwordMask: '' };

function ipfsDeployment(ipfs: Record<string, string>) {
  return {
    id: 'ipfs-deploy', projectId: 'project-1', fileName: 'index.html', providerId: 'ipfs-kubo',
    url: ipfs.gatewayUrl, deploymentId: ipfs.cid, deploymentCount: 1, target: 'production',
    status: 'ready', createdAt: 1, updatedAt: 2, ipfs,
  };
}

type DeployHandler = (body: Record<string, unknown>) => Response | Promise<Response>;

function mockFetch(options: { config?: typeof savedConfig; deploy?: DeployHandler } = {}) {
  const deployBodies: Record<string, unknown>[] = [];
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    const method = init?.method || (input instanceof Request ? input.method : 'GET');
    if (url === '/api/projects/project-1/deployments') return Response.json({ deployments: [] });
    if (url === '/api/deploy/config?providerId=ipfs-kubo') return Response.json(options.config ?? savedConfig);
    if (url === '/api/projects/project-1/deploy' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      deployBodies.push(body);
      if (options.deploy) return options.deploy(body);
      return Response.json(ipfsDeployment({ cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/' }));
    }
    return Response.json({}, { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, deployBodies };
}

function renderViewer(props: { file?: ProjectFile; streaming?: boolean; viewerOnly?: boolean } = {}) {
  return render(
    <FileViewer projectId="project-1" projectKind="prototype" file={props.file ?? htmlFile()}
      liveHtml="<html><body>Hello</body></html>" streaming={props.streaming} viewerOnly={props.viewerOnly} />,
  );
}

async function openSharePanel() {
  fireEvent.click(screen.getByRole('button', { name: /^share$/i }));
  return screen.findByRole('button', { name: en['fileViewer.ipfsShareAction'] });
}

async function openIpfsDialog() {
  fireEvent.click(await openSharePanel());
  return screen.findByRole('dialog');
}

describe('SHARE-1: top-level Deploy to IPFS action', () => {
  it('is visible in the Share panel without opening "More sharing options", and IPFS left that menu', async () => {
    mockFetch();
    renderViewer();
    const action = await openSharePanel();
    expect(action).toBeVisible();
    expect(action).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: en['fileViewer.moreSharingOptions'] }));
    expect(await screen.findByRole('menuitem', { name: /Vercel/i })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: /Cloudflare Pages/i })).toBeVisible();
    expect(screen.queryByRole('menuitem', { name: /IPFS/i })).toBeNull();
  });

  it('is disabled with the existing reason while the artifact is still generating', async () => {
    mockFetch();
    renderViewer({ streaming: true });
    const action = await openSharePanel();
    expect(action).toBeDisabled();
    expect(action).toHaveAttribute('title', en['fileViewer.shareAfterGenerationComplete']);
  });

  it('carries the view-only reason when disabled for a view-only member', () => {
    // The toolbar Share trigger is itself disabled for view-only members (asserted below), so
    // the host rule is exercised on the component with the exact props FileViewer passes.
    render(<IpfsShareAction label={en['fileViewer.ipfsShareAction']} disabled
      title={en['fileViewer.readonlySharedNoExport']} onActivate={vi.fn()} />);
    const action = screen.getByRole('button', { name: en['fileViewer.ipfsShareAction'] });
    expect(action).toBeDisabled();
    expect(action).toHaveAttribute('title', en['fileViewer.readonlySharedNoExport']);
  });

  it('cannot be reached by a view-only member because the Share trigger is disabled', () => {
    mockFetch();
    renderViewer({ viewerOnly: true });
    expect(screen.getByRole('button', { name: /^share$/i })).toBeDisabled();
    expect(screen.queryByRole('button', { name: en['fileViewer.ipfsShareAction'] })).toBeNull();
  });

  it('is absent for an artifact that is not shareable', () => {
    mockFetch();
    renderViewer({ file: imageFile() });
    const share = screen.queryByRole('button', { name: /^share$/i });
    if (share && !share.hasAttribute('disabled')) fireEvent.click(share);
    expect(screen.queryByRole('button', { name: en['fileViewer.ipfsShareAction'] })).toBeNull();
  });

  it('is a native, focusable button after the panel header controls, so Tab reaches it and Enter/Space activate it', async () => {
    mockFetch();
    renderViewer();
    const action = await openSharePanel();
    expect(action.tagName).toBe('BUTTON');
    expect(action).toHaveAttribute('type', 'button');
    expect(action.tabIndex).toBe(0);
    const more = screen.getByRole('button', { name: en['fileViewer.moreSharingOptions'] });
    // Document order is tab order here: the header controls come first, then this action.
    expect(more.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    act(() => action.focus());
    expect(document.activeElement).toBe(action);
    // A native <button> turns Enter/Space into click; jsdom does not synthesize that, so click.
    fireEvent.click(action);
    expect(await screen.findByRole('dialog')).toBeVisible();
  });
});

describe('BR-2: settings first, then the deploy confirmation', () => {
  it('opens IPFS settings first when no credentials are saved', async () => {
    mockFetch({ config: emptyConfig });
    renderViewer();
    const dialog = await openIpfsDialog();
    expect(await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsSettingsTitle'] })).toBeVisible();
    expect(within(dialog).getByRole('button', { name: en['fileViewer.ipfsImportFromShell'] })).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: en['fileViewer.ipfsShareAction'] })).toBeNull();
  });

  it('goes straight to the confirmation when credentials are saved, with an Edit settings link', async () => {
    mockFetch();
    renderViewer();
    const dialog = await openIpfsDialog();
    expect(await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsConfirmTitle'] })).toBeVisible();
    expect(within(dialog).getByText(fill(en['fileViewer.ipfsConfirmTarget'], { host: 'rpc.example', user: 'kd-user' }))).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: en['fileViewer.ipfsEditSettings'] }));
    expect(await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsSettingsTitle'] })).toBeVisible();
    expect(dialog.textContent).not.toContain('saved-ipfs-password');
  });
});

describe('BR-3 / BR-4: progress and result', () => {
  it('shows an indeterminate progress message, locks dismissal, then focuses the result heading', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const { deployBodies } = mockFetch({
      deploy: async () => {
        await gate;
        return Response.json(ipfsDeployment({ cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/' }));
      },
    });
    renderViewer();
    const dialog = await openIpfsDialog();
    fireEvent.click(await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] }));
    const status = await within(dialog).findByText(fill(en['fileViewer.ipfsProgressPin'], { host: 'rpc.example' }));
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(within(dialog).getByRole('button', { name: en['common.cancel'] })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: en['fileViewer.ipfsShareAction'] })).toBeDisabled();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeVisible();
    await act(async () => release());
    const heading = await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsResultTitle'] });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(within(dialog).getByText('bafyroot')).toBeVisible();
    expect(deployBodies[0]).toMatchObject({ providerId: 'ipfs-kubo', ipns: false });
  });

  it('ERR-3 UI: an IPNS failure keeps the CID as success, warns, and Retry IPNS redeploys with IPNS on', async () => {
    const { deployBodies } = mockFetch({
      deploy: () => Response.json(ipfsDeployment({
        cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/', ipnsKey: 'kd-project-1', ipnsError: 'publish failed',
      })),
    });
    renderViewer();
    const dialog = await openIpfsDialog();
    fireEvent.click(await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] }));
    expect(await within(dialog).findByText('bafyroot')).toBeVisible();
    expect(within(dialog).getByRole('link', { name: 'https://gw.example/ipfs/bafyroot/' })).toBeVisible();
    expect(within(dialog).getByText(en['fileViewer.ipfsIpnsWarning'])).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: en['fileViewer.ipfsRetryIpns'] }));
    await waitFor(() => expect(deployBodies).toHaveLength(2));
    expect(deployBodies[1]).toMatchObject({ providerId: 'ipfs-kubo', ipns: true });
  });
});

describe('OpenGraph link preview option (owner request 2026-12-18)', () => {
  it('is an unchecked checkbox by default; checking it sends openGraph and Retry IPNS keeps it', async () => {
    const { deployBodies } = mockFetch({
      deploy: () => Response.json(ipfsDeployment({
        cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/', ipnsKey: 'kd-project-1', ipnsError: 'publish failed',
        ogImageUrl: 'https://gw.example/ipfs/bafyimg/og-image.png',
      })),
    });
    renderViewer();
    const dialog = await openIpfsDialog();
    const option = await within(dialog).findByRole('checkbox', { name: en['fileViewer.ipfsOpenGraphOption'] });
    expect(option).not.toBeChecked();
    fireEvent.click(option);
    expect(option).toBeChecked();
    fireEvent.click(within(dialog).getByRole('button', { name: en['fileViewer.ipfsShareAction'] }));
    await waitFor(() => expect(deployBodies).toHaveLength(1));
    expect(deployBodies[0]).toMatchObject({ providerId: 'ipfs-kubo', openGraph: true });
    expect(await within(dialog).findByRole('link', { name: 'https://gw.example/ipfs/bafyimg/og-image.png' })).toBeVisible();
    expect(within(dialog).getByRole('button', { name: en['fileViewer.ipfsCopyOgImage'] })).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: en['fileViewer.ipfsRetryIpns'] }));
    await waitFor(() => expect(deployBodies).toHaveLength(2));
    expect(deployBodies[1]).toMatchObject({ ipns: true, openGraph: true });
  });

  it('negative control: left unchecked, the request carries no openGraph field', async () => {
    const { deployBodies } = mockFetch({
      deploy: () => Response.json(ipfsDeployment({ cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/' })),
    });
    renderViewer();
    const dialog = await openIpfsDialog();
    fireEvent.click(await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] }));
    await waitFor(() => expect(deployBodies).toHaveLength(1));
    expect(deployBodies[0]).not.toHaveProperty('openGraph');
  });

  it('explains a preview image that could not be made, keeping the result', async () => {
    mockFetch({
      deploy: () => Response.json(ipfsDeployment({
        cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/', ogImageError: 'render_timeout',
      })),
    });
    renderViewer();
    const dialog = await openIpfsDialog();
    fireEvent.click(await within(dialog).findByRole('checkbox', { name: en['fileViewer.ipfsOpenGraphOption'] }));
    fireEvent.click(within(dialog).getByRole('button', { name: en['fileViewer.ipfsShareAction'] }));
    expect(await within(dialog).findByText(en['fileViewer.ipfsOgImageFailed'])).toBeVisible();
    expect(within(dialog).getByText('bafyroot')).toBeVisible();
  });

  it('does not show the Vercel Team ID / Team slug fields in the IPFS dialog', async () => {
    mockFetch({});
    renderViewer();
    const dialog = await openIpfsDialog();
    await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] });
    expect(within(dialog).queryByText(en['fileViewer.vercelTeamId'])).toBeNull();
    expect(within(dialog).queryByText(en['fileViewer.vercelTeamSlug'])).toBeNull();
  });
});

describe('ERR-1/2: error codes map to localized messages', () => {
  it.each([
    ['IPFS_AUTH_FAILED', 400, en['fileViewer.ipfsErrorAuth'], 'edit-settings'],
    ['IPFS_UNREACHABLE', 502, fill(en['fileViewer.ipfsErrorUnreachable'], { host: 'rpc.example' }), 'retry'],
    ['IPFS_PIN_FAILED', 502, en['fileViewer.ipfsErrorPin'], 'retry'],
    ['IPFS_RPC_URL_INVALID', 400, en['fileViewer.ipfsErrorUrlInvalid'], 'edit-settings'],
    ['IPFS_DEPLOY_SIGN_IN_REQUIRED', 403, en['fileViewer.ipfsSignInRequired'], null],
  ] as const)('%s shows its localized message and recovery action', async (code, status, message, action) => {
    const { deployBodies } = mockFetch({
      deploy: () => Response.json({ error: { code, message: 'raw daemon text' } }, { status }),
    });
    renderViewer();
    const dialog = await openIpfsDialog();
    fireEvent.click(await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(message);
    expect(alert).not.toHaveTextContent('raw daemon text');
    expect(dialog.textContent).not.toContain('saved-ipfs-password');
    if (action === 'edit-settings') {
      const edit = within(alert).getByRole('button', { name: en['fileViewer.ipfsEditSettings'] });
      // UX-1 / ERR-1: focus moves to "Edit settings" on rejected credentials or a bad URL.
      await waitFor(() => expect(document.activeElement).toBe(edit));
    } else if (action === 'retry') {
      fireEvent.click(within(alert).getByRole('button', { name: en['preview.retry'] }));
      await waitFor(() => expect(deployBodies).toHaveLength(2));
    } else {
      expect(within(alert).queryByRole('button')).toBeNull();
    }
  });
});

describe('UX-1: keyboard focus stays inside the IPFS dialog', () => {
  it('names the dialog, takes focus on open, and returns it to Share on close', async () => {
    mockFetch();
    renderViewer();
    const dialog = await openIpfsDialog();
    expect(dialog).toHaveAccessibleName();
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.click(within(dialog).getByRole('button', { name: en['common.cancel'] }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: /^share$/i })));
  });

  it('keeps focus in the dialog while a deploy runs and locks the provider choice', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    mockFetch({
      deploy: async () => {
        await gate;
        return Response.json(ipfsDeployment({ cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/' }));
      },
    });
    renderViewer();
    const dialog = await openIpfsDialog();
    const deploy = await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] });
    deploy.focus();
    fireEvent.click(deploy);
    await within(dialog).findByText(fill(en['fileViewer.ipfsProgressPin'], { host: 'rpc.example' }));
    await waitFor(() => {
      expect(document.activeElement).not.toBe(document.body);
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    expect(within(dialog).getByRole('combobox')).toBeDisabled();
    await act(async () => release());
  });

  it.each([
    ['IPFS_UNREACHABLE', 502, 'retry'],
    ['IPFS_DEPLOY_SIGN_IN_REQUIRED', 403, null],
  ] as const)('%s moves focus to the error so the next Tab stays in the dialog', async (code, status, action) => {
    mockFetch({ deploy: () => Response.json({ error: { code, message: 'raw daemon text' } }, { status }) });
    renderViewer();
    const dialog = await openIpfsDialog();
    fireEvent.click(await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] }));
    const alert = await within(dialog).findByRole('alert');
    const target = action === 'retry' ? within(alert).getByRole('button', { name: en['preview.retry'] }) : alert;
    await waitFor(() => expect(document.activeElement).toBe(target));
  });

  it('wraps Tab from the last control back to the first', async () => {
    mockFetch();
    renderViewer();
    const dialog = await openIpfsDialog();
    const cancel = within(dialog).getByRole('button', { name: en['common.cancel'] });
    await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] });
    cancel.focus();
    fireEvent.keyDown(cancel, { key: 'Tab' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(cancel);
  });

  it('moves focus to the new panel heading when "Edit settings" or "Back to deploy" replaces the panel', async () => {
    mockFetch();
    renderViewer();
    const dialog = await openIpfsDialog();
    const edit = await within(dialog).findByRole('button', { name: en['fileViewer.ipfsEditSettings'] });
    edit.focus();
    fireEvent.click(edit);
    const settings = await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsSettingsTitle'] });
    await waitFor(() => expect(document.activeElement).toBe(settings));
    const back = within(dialog).getByRole('button', { name: en['fileViewer.ipfsBackToDeploy'] });
    back.focus();
    fireEvent.click(back);
    const confirm = await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsConfirmTitle'] });
    await waitFor(() => expect(document.activeElement).toBe(confirm));
  });

  it('moves focus to the settings heading when the error\'s "Edit settings" action is used', async () => {
    mockFetch({ deploy: () => Response.json({ error: { code: 'IPFS_AUTH_FAILED', message: 'raw daemon text' } }, { status: 400 }) });
    renderViewer();
    const dialog = await openIpfsDialog();
    fireEvent.click(await within(dialog).findByRole('button', { name: en['fileViewer.ipfsShareAction'] }));
    const alert = await within(dialog).findByRole('alert');
    const edit = within(alert).getByRole('button', { name: en['fileViewer.ipfsEditSettings'] });
    await waitFor(() => expect(document.activeElement).toBe(edit));
    fireEvent.click(edit);
    const settings = await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsSettingsTitle'] });
    await waitFor(() => expect(document.activeElement).toBe(settings));
  });

  it('moves focus to the deploy heading after Save replaces the settings panel', async () => {
    const { fetchMock } = mockFetch({ config: emptyConfig });
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (input, init) => {
      if (String(input) === '/api/deploy/config' && init?.method === 'PUT') return Response.json(savedConfig);
      return base(input, init);
    });
    renderViewer();
    const dialog = await openIpfsDialog();
    await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsSettingsTitle'] });
    const save = within(dialog).getByRole('button', { name: en['fileViewer.save'] });
    save.focus();
    fireEvent.click(save);
    const confirm = await within(dialog).findByRole('heading', { name: en['fileViewer.ipfsConfirmTitle'] });
    await waitFor(() => expect(document.activeElement).toBe(confirm));
  });
});
