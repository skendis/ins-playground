import {
  createFrontendPlugin,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';

import { rootRouteRef } from './routes';

export const page = PageBlueprint.make({
  params: {
    path: '/skills-marketplace',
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
