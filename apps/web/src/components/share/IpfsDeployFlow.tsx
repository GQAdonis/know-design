// KnowDesign: the IPFS branch of FileViewer's deploy modal (SPEC BR-2..BR-7).
// Settings first when no credentials are saved, otherwise a deploy
// confirmation with an "Edit settings" link; an honest indeterminate progress
// state; the result with copy actions; and localized, recoverable errors.

import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@open-design/components';
import type { DeploymentInfo } from '@open-design/contracts';
import { useT } from '../../i18n';
import type { WebDeployConfigResponse } from '../../providers/registry';
import { Icon } from '../Icon';
import { IpfsDeployFields, IpfsDeploymentDetails } from '../IpfsDeployFields';
import { describeIpfsDeployError, hasIpfsCredentials, IPFS_KUBO_PROVIDER, ipfsRpcHost } from './ipfs-deploy-model';
import styles from './IpfsDeployFlow.module.css';

const ELAPSED_TICK_MS = 1000;

export interface IpfsDeployFlowError {
  message: string;
  code: string | null;
}

export interface IpfsDeployFlowProps {
  /** The modal's loaded deploy config; ignored unless it belongs to ipfs-kubo. */
  config: WebDeployConfigResponse | null;
  /** The current IPFS deployment of this file, if any. */
  deployment: DeploymentInfo | null | undefined;
  deploying: boolean;
  error: IpfsDeployFlowError | null;
  onConfigChange: (config: WebDeployConfigResponse) => void;
  onError: (message: string | null) => void;
  /** Runs one deploy; resolves true when the daemon reported a successful deployment. */
  onDeploy: (options: { ipns: boolean; openGraph: boolean }) => Promise<boolean>;
}

type FlowView = 'settings' | 'confirm';

function useElapsedSeconds(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const startedAt = Date.now();
    setSeconds(0);
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, ELAPSED_TICK_MS);
    return () => window.clearInterval(timer);
  }, [running]);
  return seconds;
}

export function IpfsDeployFlow({ config, deployment, deploying, error, onConfigChange, onError, onDeploy }: IpfsDeployFlowProps) {
  const t = useT();
  const titleId = useId();
  const ipfsConfig = config?.providerId === IPFS_KUBO_PROVIDER ? config : null;
  const hasCredentials = hasIpfsCredentials(ipfsConfig);
  // The first loaded config decides the entry view; later imports must not
  // yank the user out of settings before they press Save.
  const [chosenView, setChosenView] = useState<FlowView | null>(null);
  const view: FlowView = chosenView ?? (hasCredentials ? 'confirm' : 'settings');
  useEffect(() => {
    if (chosenView === null && ipfsConfig) setChosenView(hasCredentials ? 'confirm' : 'settings');
  }, [chosenView, hasCredentials, ipfsConfig]);

  const [ipns, setIpns] = useState(ipfsConfig?.ipnsDefault === true);
  useEffect(() => {
    setIpns(ipfsConfig?.ipnsDefault === true);
  }, [ipfsConfig?.ipnsDefault]);
  const [lastIpns, setLastIpns] = useState(false);
  // Off by default: a preview adds a capture and a second upload to every deploy.
  const [openGraph, setOpenGraph] = useState(false);
  const [lastOpenGraph, setLastOpenGraph] = useState(false);
  const [focusResult, setFocusResult] = useState(false);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorActionRef = useRef<HTMLButtonElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusPanelHeadingRef = useRef(false);
  const elapsed = useElapsedSeconds(deploying);

  const host = ipfsRpcHost(ipfsConfig?.rpcUrl);
  const errorView = error ? describeIpfsDeployError(error.code, host) : null;
  const errorMessage = error ? (errorView ? t(errorView.messageKey, errorView.vars) : error.message) : null;

  useEffect(() => {
    if (!focusResult || !deployment?.ipfs) return;
    resultHeadingRef.current?.focus();
    setFocusResult(false);
  }, [deployment, focusResult]);

  // UX-1: a running deploy disables every control, including the one that
  // started it. Focus waits on the progress line instead of dropping to <body>.
  useEffect(() => {
    if (deploying) progressRef.current?.focus();
  }, [deploying]);

  // ERR-1 / UX-1: a failed deploy moves focus to its recovery action
  // ("Edit settings" or "Retry"), or to the message when there is none.
  const errorKey = error ? `${error.code ?? ''}:${error.message}` : null;
  useEffect(() => {
    if (!errorKey || deploying) return;
    (errorActionRef.current ?? errorRef.current)?.focus();
  }, [deploying, errorKey]);

  // UX-1: "Edit settings", "Back to deploy" and Save each replace the panel
  // that holds them. Focus follows to the new panel's heading; the first view
  // is not a change, so the dialog's own initial focus is left alone.
  useEffect(() => {
    if (!focusPanelHeadingRef.current) return;
    focusPanelHeadingRef.current = false;
    panelHeadingRef.current?.focus();
  }, [view]);

  function showView(next: FlowView) {
    focusPanelHeadingRef.current = next !== view;
    setChosenView(next);
  }

  async function run(withIpns: boolean, withOpenGraph: boolean) {
    setLastIpns(withIpns);
    setLastOpenGraph(withOpenGraph);
    const ok = await onDeploy({ ipns: withIpns, openGraph: withOpenGraph });
    if (ok) setFocusResult(true);
  }

  function openSettings() {
    onError(null);
    showView('settings');
  }

  const progressText = deploying
    ? lastOpenGraph
      ? t('fileViewer.ipfsProgressOpenGraph', { host })
      : lastIpns
        ? t('fileViewer.ipfsProgressPinIpns')
        : t('fileViewer.ipfsProgressPin', { host })
    : '';

  return (
    <section className={styles.flow} aria-labelledby={titleId}>
      {view === 'settings' ? (
        <div className={styles.panel} key="settings">
          <div className={styles.headRow}>
            <h3 id={titleId} ref={panelHeadingRef} tabIndex={-1} className={styles.title}>{t('fileViewer.ipfsSettingsTitle')}</h3>
            {hasCredentials ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => showView('confirm')}>
                {t('fileViewer.ipfsBackToDeploy')}
              </Button>
            ) : null}
          </div>
          {!hasCredentials ? <p className={styles.hint}>{t('fileViewer.ipfsSettingsNeeded')}</p> : null}
          <IpfsDeployFields
            config={ipfsConfig}
            onConfigChange={onConfigChange}
            onError={onError}
            onSaved={(next) => {
              if (hasIpfsCredentials(next)) showView('confirm');
            }}
          />
        </div>
      ) : (
        <div className={styles.panel} key="confirm">
          <div className={styles.headRow}>
            <h3 id={titleId} ref={panelHeadingRef} tabIndex={-1} className={styles.title}>{t('fileViewer.ipfsConfirmTitle')}</h3>
            <Button type="button" variant="ghost" size="sm" disabled={deploying} onClick={openSettings}>
              {t('fileViewer.ipfsEditSettings')}
            </Button>
          </div>
          <p className={styles.target}>
            {t('fileViewer.ipfsConfirmTarget', { host, user: ipfsConfig?.username ?? '' })}
          </p>
          <label className={styles.checkbox}>
            <input type="checkbox" checked={ipns} disabled={deploying} onChange={(e) => setIpns(e.target.checked)} />
            <span>{t('fileViewer.ipfsIpnsDefault')}</span>
          </label>
          <label className={styles.checkbox}>
            <input type="checkbox" checked={openGraph} disabled={deploying} onChange={(e) => setOpenGraph(e.target.checked)} />
            <span>{t('fileViewer.ipfsOpenGraphOption')}</span>
          </label>
          <p className={styles.notice}>{t('fileViewer.ipfsPublicNotice')}</p>
          <div className={styles.actions}>
            <Button type="button" variant="primary" disabled={deploying} aria-busy={deploying}
              onClick={() => { void run(ipns, openGraph); }}>
              {t('fileViewer.ipfsShareAction')}
            </Button>
          </div>
        </div>
      )}

      <div ref={progressRef} tabIndex={-1} className={styles.progress} data-active={deploying ? 'true' : 'false'}>
        {deploying ? <Icon name="share-spinner" size={13} strokeWidth={2} className="icon-spin" /> : null}
        <span role="status" aria-live="polite">{progressText}</span>
        {deploying ? (
          <span className={styles.elapsed}>{t('fileViewer.ipfsElapsed', { seconds: elapsed })}</span>
        ) : null}
      </div>

      {errorMessage && !deploying ? (
        <div ref={errorRef} tabIndex={-1} className={styles.error} role="alert">
          <p>{errorMessage}</p>
          {errorView?.action === 'edit-settings' ? (
            <Button ref={errorActionRef} type="button" variant="secondary" size="sm" onClick={openSettings}>
              {t('fileViewer.ipfsEditSettings')}
            </Button>
          ) : errorView?.action === 'retry' ? (
            <Button ref={errorActionRef} type="button" variant="secondary" size="sm" onClick={() => { void run(lastIpns, lastOpenGraph); }}>
              {t('preview.retry')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {view === 'confirm' && !deploying ? (
        <IpfsDeploymentDetails
          deployment={deployment}
          headingRef={resultHeadingRef}
          busy={deploying}
          onRetryIpns={() => { void run(true, lastOpenGraph); }}
        />
      ) : null}
    </section>
  );
}
