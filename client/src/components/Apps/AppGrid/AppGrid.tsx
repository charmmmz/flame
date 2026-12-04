import classes from './AppGrid.module.css';
import { Link } from 'react-router-dom';
import { App } from '../../../interfaces/App';
import appCategories from '../app-categories.json';

import { AppCard } from '../AppCard/AppCard';
import { Message } from '../../UI';
import { useKumaStatuses } from '../useKumaStatuses';

interface Props {
  apps: App[];
  totalApps?: number;
  searching: boolean;
}

export const AppGrid = (props: Props): JSX.Element => {
  const statuses = useKumaStatuses();

  if (!props.apps.length) {
    if (props.searching) {
      return <Message>No apps match your search criteria</Message>;
    }
    if (props.totalApps) {
      return (
        <Message>
          There are no pinned applications. You can pin them from the{' '}
          <Link to="/applications">/applications</Link> menu
        </Message>
      );
    }
    return (
      <Message>
        You don't have any applications. You can add a new one from{' '}
        <Link to="/applications">/applications</Link> menu
      </Message>
    );
  }

  const uncategorized: App[] = [];
  const buckets = new Map<string, App[]>(appCategories.map(({ id }) => [id, []]));
  buckets.set('', uncategorized);
  for (const app of props.apps) {
    const bucket = buckets.get(app.category ?? '') ?? uncategorized;
    bucket.push(app);
  }
  const categories = [...appCategories, { id: '', name: 'Uncategorized' }];
  const groups = categories
    .map((category) => ({
      ...category,
      apps: buckets.get(category.id) ?? [],
    }))
    .filter((group) => group.apps.length > 0);
  const showHeadings = groups.some(({ id }) => id !== '');

  return (
    <>
      {groups.map(({ id, name, apps }) => (
        <section key={id} className={classes.Group}>
          {showHeadings && <h3>{name}</h3>}
          <div className={classes.AppGrid}>
            {apps.map((app) => <AppCard key={app.id} app={app} status={statuses[app.id]} />)}
          </div>
        </section>
      ))}
    </>
  );
};
