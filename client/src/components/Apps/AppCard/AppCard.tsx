import classes from './AppCard.module.css';
import { Icon } from '../../UI';
import { iconParser, isDarkBackground, isImage, isSvg, isUrl, urlParser } from '../../../utility';

import { App } from '../../../interfaces';
import { useSelector } from 'react-redux';
import { State } from '../../../store/reducers';
import type { KumaStatus } from '../useKumaStatuses';

interface Props {
  app: App;
  status?: KumaStatus;
}

const statusLabels: Record<KumaStatus, string> = {
  up: 'Online',
  down: 'Offline',
  pending: 'Checking',
  maintenance: 'Maintenance',
  unknown: 'Status unknown',
};

export const AppCard = ({ app, status }: Props): JSX.Element => {
  const { config } = useSelector((state: State) => state.config);
  const darkBackground = useSelector((state: State) =>
    isDarkBackground(state.theme.activeTheme.colors.background)
  );

  const [displayUrl, redirectUrl] = urlParser(app.url);

  let iconEl: JSX.Element;
  const icon = (darkBackground ? app.iconDark : app.iconLight) || app.icon;

  if (isImage(icon)) {
    const source = isUrl(icon) ? icon : `/uploads/${icon}`;

    iconEl = (
      <img
        src={source}
        alt={`${app.name} icon`}
        className={classes.CustomIcon}
      />
    );
  } else if (isSvg(icon)) {
    const source = isUrl(icon) ? icon : `/uploads/${icon}`;

    iconEl = (
      <div className={classes.CustomIcon}>
        <svg
          key={source}
          data-src={source}
          fill="var(--color-primary)"
          className={classes.CustomIcon}
        ></svg>
      </div>
    );
  } else {
    iconEl = <Icon icon={iconParser(icon)} />;
  }

  return (
    <a
      href={redirectUrl}
      target={config.appsSameTab ? '' : '_blank'}
      rel="noreferrer"
      className={classes.AppCard}
    >
      <div className={classes.AppCardIcon}>
        {iconEl}
        {status && (
          <span
            className={classes.KumaStatus}
            data-kuma-status={status}
            role="img"
            aria-label={statusLabels[status]}
            title={statusLabels[status]}
          />
        )}
      </div>
      <div className={classes.AppCardDetails}>
        <h5>{app.name}</h5>
        <span>{!app.description.length ? displayUrl : app.description}</span>
      </div>
    </a>
  );
};
