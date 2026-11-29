import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import { ScmIntegrations } from '@backstage/integration';
import { scaffolderActionsExtensionPoint } from '@backstage/plugin-scaffolder-node';
import { createGithubContentsCommitAction } from './actions/githubContentsCommit';

export const scaffolderModuleSkillInstall = createBackendModule({
  pluginId: 'scaffolder',
  moduleId: 'skill-install',
  register(reg) {
    reg.registerInit({
      deps: {
        logger: coreServices.logger,
        config: coreServices.rootConfig,
        scaffolder: scaffolderActionsExtensionPoint,
      },
      async init({ logger, config, scaffolder }) {
        scaffolder.addActions(
          createGithubContentsCommitAction({
            integrations: ScmIntegrations.fromConfig(config),
          }),
        );
        logger.info('Registered github:contents:commit scaffolder action');
      },
    });
  },
});
