// KnowDesign: settings and result details for the ipfs-kubo deploy provider.
// Rendered by the IPFS deploy flow (share/IpfsDeployFlow) inside FileViewer's
// deploy modal, so the upstream-owned modal only gains one branch
// (docs/knowdesign-upstream-sync.md).

import { useEffect, useId, useRef, useState, type MouseEvent, type Ref } from 'react';
import { Button, Input, VisuallyHidden } from '@open-design/components';
import { isOpenDesignHostAvailable } from '@open-design/host';
import { DEFAULT_IPFS_RPC_URL, type DeploymentInfo } from '@open-design/contracts';
import { useT } from '../i18n';
import { copyToClipboard } from '../lib/copy-to-clipboard';
import {
  IPFS_KUBO_PROVIDER_ID,
  importDeployEnv,
  openExternalTarget,
  updateDeployConfig,
  type WebDeployConfigResponse,
} from '../providers/registry';
import { describeIpfsDeployError, errorCodeOf, ipfsRpcHost, ipnsPublishFailed } from './share/ipfs-deploy-model';
import styles from './IpfsDeployFields.module.css';

const COPIED_RESET_MS = 2000;

export interface IpfsDeployFieldsProps {
  config: WebDeployConfigResponse | null;
  onConfigChange: (config: WebDeployConfigResponse) => void;
  onError: (message: string | null) => void;
  /** Called after an explicit Save succeeds (not after Import). */
  onSaved?: (config: WebDeployConfigResponse) => void;
}

export function IpfsDeployFields({ config, onConfigChange, onError, onSaved }: IpfsDeployFieldsProps) {
  const t = useT();
  const rpcUrlId = useId();
  const [rpcUrl, setRpcUrl] = useState(config?.rpcUrl ?? '');
  const [username, setUsername] = useState(config?.username ?? '');
  const [password, setPassword] = useState('');
  const [gatewayUrl, setGatewayUrl] = useState(config?.gatewayUrl ?? '');
  const [ipnsDefault, setIpnsDefault] = useState(config?.ipnsDefault === true);
  const [busy, setBusy] = useState<'save' | 'import' | null>(null);
  const [importedFrom, setImportedFrom] = useState<'daemon-env' | 'login-shell' | null>(null);

  useEffect(() => {
    setRpcUrl(config?.rpcUrl ?? '');
    setUsername(config?.username ?? '');
    setGatewayUrl(config?.gatewayUrl ?? '');
    setIpnsDefault(config?.ipnsDefault === true);
  }, [config?.rpcUrl, config?.username, config?.gatewayUrl, config?.ipnsDefault]);

  function reportError(err: unknown) {
    const mapped = describeIpfsDeployError(errorCodeOf(err), ipfsRpcHost(rpcUrl));
    if (mapped) {
      onError(t(mapped.messageKey, mapped.vars));
      return;
    }
    onError(err instanceof Error ? err.message : String(err));
  }

  async function save() {
    setBusy('save');
    onError(null);
    try {
      const next = await updateDeployConfig({
        providerId: IPFS_KUBO_PROVIDER_ID,
        rpcUrl: rpcUrl.trim() || DEFAULT_IPFS_RPC_URL,
        username: username.trim(),
        gatewayUrl: gatewayUrl.trim(),
        ipnsDefault,
        ...(password ? { password } : {}),
      });
      if (next) {
        setPassword('');
        onConfigChange(next);
        onSaved?.(next);
      }
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(null);
    }
  }

  async function importFromShell() {
    setBusy('import');
    onError(null);
    try {
      const result = await importDeployEnv(IPFS_KUBO_PROVIDER_ID);
      setImportedFrom(result.source);
      onConfigChange(result.config);
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(null);
    }
  }

  const rpcUrlIsDefault = rpcUrl.trim() === DEFAULT_IPFS_RPC_URL;

  return (
    <div className={styles.fields}>
      <div className={styles.importRow}>
        <Button type="button" variant="secondary" size="sm" disabled={busy !== null} onClick={() => { void importFromShell(); }}>
          {busy === 'import' ? t('fileViewer.ipfsImporting') : t('fileViewer.ipfsImportFromShell')}
        </Button>
        {importedFrom ? (
          <span className={styles.hint} role="status">
            {importedFrom === 'login-shell' ? t('fileViewer.ipfsImportedShell') : t('fileViewer.ipfsImportedEnv')}
          </span>
        ) : null}
      </div>
      <div className={styles.field}>
        <div className={styles.labelRow}>
          <label className={styles.label} htmlFor={rpcUrlId}>{t('fileViewer.ipfsRpcUrl')}</label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={styles.inlineAction}
            disabled={busy !== null || rpcUrlIsDefault}
            onClick={() => setRpcUrl(DEFAULT_IPFS_RPC_URL)}
          >
            {t('fileViewer.ipfsRpcUrlReset')}
          </Button>
        </div>
        <Input
          id={rpcUrlId}
          value={rpcUrl}
          placeholder={DEFAULT_IPFS_RPC_URL}
          dir="ltr"
          inputMode="url"
          onChange={(e) => setRpcUrl(e.target.value)}
          spellCheck={false}
        />
      </div>
      <div className={styles.pair}>
        <label className={styles.field}>
          <span className={styles.label}>{t('fileViewer.ipfsUsername')}</span>
          <Input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" spellCheck={false} />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>{t('fileViewer.ipfsPassword')}</span>
          <Input
            type="password"
            value={password}
            autoComplete="current-password"
            placeholder={config?.passwordMask ? t('fileViewer.ipfsPasswordReuseHint') : t('fileViewer.ipfsPasswordPlaceholder')}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      </div>
      <label className={styles.field}>
        <span className={styles.label}>{t('fileViewer.ipfsGatewayUrl')}</span>
        <Input value={gatewayUrl} dir="ltr" inputMode="url" onChange={(e) => setGatewayUrl(e.target.value)} spellCheck={false} />
      </label>
      <label className={styles.checkbox}>
        <input type="checkbox" checked={ipnsDefault} onChange={(e) => setIpnsDefault(e.target.checked)} />
        <span>{t('fileViewer.ipfsIpnsDefault')}</span>
      </label>
      <div className={styles.footer}>
        <p className={styles.notice}>{t('fileViewer.ipfsPublicNotice')}</p>
        <Button type="button" variant="ghost" size="sm" disabled={busy !== null} onClick={() => { void save(); }}>
          {busy === 'save' ? t('fileViewer.savingConfig') : t('fileViewer.save')}
        </Button>
      </div>
    </div>
  );
}

/** Opens a result link in the system browser on desktop; on the web the anchor's new tab applies. */
function openResultLink(event: MouseEvent<HTMLAnchorElement>, url: string) {
  if (!isOpenDesignHostAvailable()) return;
  event.preventDefault();
  void openExternalTarget(url);
}

type CopyTarget = 'cid' | 'gateway' | 'ipns' | 'og-image';

interface ValueRowProps {
  label: string;
  value: string;
  copyLabel: string;
  copied: boolean;
  isLink: boolean;
  onCopy: () => void;
}

function ValueRow({ label, value, copyLabel, copied, isLink, onCopy }: ValueRowProps) {
  const t = useT();
  return (
    <div className={styles.valueRow}>
      <dt>{label}</dt>
      <dd>
        {isLink ? (
          <a className={styles.value} href={value} target="_blank" rel="noreferrer noopener" dir="ltr"
            onClick={(event) => openResultLink(event, value)}>
            {value}
          </a>
        ) : (
          <code className={styles.value} dir="ltr">{value}</code>
        )}
        <Button type="button" variant="ghost" size="sm" className={styles.copyButton} aria-label={copyLabel} onClick={onCopy}>
          {copied ? t('fileViewer.copied') : t('fileViewer.ipfsCopy')}
        </Button>
      </dd>
    </div>
  );
}

export interface IpfsDeploymentDetailsProps {
  deployment: DeploymentInfo | null | undefined;
  /** Receives focus after a deploy succeeds (UX-1). */
  headingRef?: Ref<HTMLHeadingElement>;
  /** BR-4: re-runs the deploy with IPNS on when the IPNS publish failed. */
  onRetryIpns?: () => void;
  /** Disables recovery actions while a request is in flight. */
  busy?: boolean;
}

/** CIDv1, gateway and IPNS links for an IPFS deployment result, each with a copy action. */
export function IpfsDeploymentDetails({ deployment, headingRef, onRetryIpns, busy = false }: IpfsDeploymentDetailsProps) {
  const t = useT();
  const headingId = useId();
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const resetTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
  }, []);
  const ipfs = deployment?.ipfs;
  if (!ipfs) return null;

  async function copy(target: CopyTarget, value: string) {
    const ok = await copyToClipboard(value);
    setCopied(ok ? target : null);
    setAnnouncement(ok ? t('fileViewer.copied') : t('useEverywhere.copyFailed'));
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => {
      setCopied(null);
      setAnnouncement('');
    }, COPIED_RESET_MS);
  }

  const ipnsFailed = ipnsPublishFailed(ipfs);
  return (
    <section className={styles.result} aria-labelledby={headingId}>
      <h3 id={headingId} ref={headingRef} tabIndex={-1} className={styles.resultTitle}>
        {t('fileViewer.ipfsResultTitle')}
      </h3>
      <dl className={styles.details}>
        <ValueRow label={t('fileViewer.ipfsCid')} value={ipfs.cid} isLink={false}
          copyLabel={t('fileViewer.ipfsCopyCid')} copied={copied === 'cid'}
          onCopy={() => { void copy('cid', ipfs.cid); }} />
        <ValueRow label={t('fileViewer.ipfsGatewayLink')} value={ipfs.gatewayUrl} isLink
          copyLabel={t('fileViewer.ipfsCopyGateway')} copied={copied === 'gateway'}
          onCopy={() => { void copy('gateway', ipfs.gatewayUrl); }} />
        {ipfs.ipnsUrl ? (
          <ValueRow label={t('fileViewer.ipfsIpnsLink')} value={ipfs.ipnsUrl} isLink
            copyLabel={t('fileViewer.ipfsCopyIpns')} copied={copied === 'ipns'}
            onCopy={() => { void copy('ipns', ipfs.ipnsUrl!); }} />
        ) : null}
        {ipfs.ogImageUrl ? (
          <ValueRow label={t('fileViewer.ipfsOgImage')} value={ipfs.ogImageUrl} isLink
            copyLabel={t('fileViewer.ipfsCopyOgImage')} copied={copied === 'og-image'}
            onCopy={() => { void copy('og-image', ipfs.ogImageUrl!); }} />
        ) : null}
      </dl>
      {ipfs.ogImageError ? (
        <div className={styles.warning} role="status">
          <p>{t('fileViewer.ipfsOgImageFailed')}</p>
        </div>
      ) : null}
      {ipnsFailed ? (
        <div className={styles.warning} role="alert">
          <p>{t('fileViewer.ipfsIpnsWarning')}</p>
          {onRetryIpns ? (
            <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={onRetryIpns}>
              {t('fileViewer.ipfsRetryIpns')}
            </Button>
          ) : null}
        </div>
      ) : null}
      <VisuallyHidden role="status" aria-live="polite">{announcement}</VisuallyHidden>
    </section>
  );
}
