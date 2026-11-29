import {
  createFrontendPlugin,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';
import StorefrontIcon from '@material-ui/icons/Storefront';

import { rootRouteRef } from './routes';

export const page = PageBlueprint.make({
  params: {
    path: '/skills-marketplace',
    title: 'Skills Marketplace',
    icon: <StorefrontIcon />,
    routeRef: rootRouteRef,
    loader: () =>
      import('./components/SkillsMarketplacePage').then(m => (
        <m.SkillsMarketplacePage />
      )),
  },
});

export const skillsMarketplacePlugin = createFrontendPlugin({
  pluginId: 'skills-marketplace',
  info: { packageJson: () => import('../package.json') },
  extensions: [page],
  routes: {
    root: rootRouteRef,
  }
});
