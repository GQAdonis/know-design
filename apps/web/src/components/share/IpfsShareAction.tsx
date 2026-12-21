import { Button } from '@open-design/components';
import styles from './IpfsShareAction.module.css';

export interface IpfsShareActionProps {
  label: string;
  disabled: boolean;
  /** The existing reason tooltip (generating / view-only), as on the other share actions. */
  title?: string;
  onActivate: () => void;
}

/**
 * KnowDesign BR-1: "Deploy to IPFS" as a top-level Share-panel action, so it
 * is reachable without opening "More sharing options". A native button, so
 * Tab reaches it and Enter/Space activate it. The host owns permissions and
 * the deploy flow; this only renders the entry point.
 */
export function IpfsShareAction({ label, disabled, title, onActivate }: IpfsShareActionProps) {
  return (
    <div className={styles.row}>
      <Button
        type="button"
        className={styles.action}
        disabled={disabled}
        title={title}
        data-testid="ipfs-share-action"
        onClick={onActivate}
      >
        <svg className={styles.icon} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          <path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z" />
          <path d="M12 12v9.5M12 12l8.5-5M12 12 3.5 7" />
        </svg>
        <span className={styles.label}>{label}</span>
      </Button>
    </div>
  );
}
