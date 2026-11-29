import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import { ScmIntegrations } from '@backstage/integration';
import { Octokit } from 'octokit';
import fs from 'fs-extra';
import { join, relative, sep } from 'path';

async function listWorkspaceFiles(
  dir: string,
  root: string,
): Promise<{ path: string; absolutePath: string }[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: { path: string; absolutePath: string }[] = [];
  for (const entry of entries) {
    const absolutePath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listWorkspaceFiles(absolutePath, root)));
    } else if (entry.isFile()) {
      files.push({
        path: relative(root, absolutePath).split(sep).join('/'),
        absolutePath,
      });
    }
  }
  return files;
}

// Commits every file in the scaffolder workspace to an existing GitHub
// repository branch in a single commit, using the Git data API. The new tree
// is based on the current HEAD tree, so existing repository contents are
// preserved and files at existing paths are updated in place. Requires only
// "Contents: Read and write" on the target repository.
export function createGithubContentsCommitAction(options: {
  integrations: ScmIntegrations;
}) {
  return createTemplateAction({
    id: 'github:contents:commit',
    description:
      'Commits the workspace contents to an existing GitHub repository branch in one commit, preserving all existing files.',
    schema: {
      input: {
        repoUrl: z =>
          z
            .string()
            .describe('e.g. github.com?owner=skendis&repo=ins-playground'),
        commitMessage: z => z.string().optional(),
        branch: z => z.string().optional(),
      },
      output: {
        commitHash: z => z.string(),
        repoContentsUrl: z => z.string(),
      },
    },
    async handler(ctx) {
      const {
        repoUrl,
        commitMessage = 'Update from Backstage',
        branch = 'main',
      } = ctx.input;

      const [host, query] = repoUrl.split('?');
      const params = new URLSearchParams(query ?? '');
      const owner = params.get('owner');
      const repo = params.get('repo');
      if (!host || !owner || !repo) {
        throw new Error(
          `Invalid repoUrl "${repoUrl}", expected e.g. github.com?owner=skendis&repo=ins-playground`,
        );
      }

      const integration = options.integrations.github.byUrl(`https://${host}`);
      const token = integration?.config.token;
      if (!token) {
        throw new Error(
          `No GitHub token configured for host ${host}. Set the GITHUB_TOKEN environment variable (see app-config.yaml integrations).`,
        );
      }
      const octokit = new Octokit({ auth: token });

      const files = await listWorkspaceFiles(ctx.workspacePath, ctx.workspacePath);
      if (files.length === 0) {
        throw new Error('Workspace is empty, nothing to commit');
      }
      ctx.logger.info(
        `Committing ${files.length} file(s) to ${owner}/${repo}@${branch}`,
      );

      const buildAndPushCommit = async (): Promise<string> => {
        const ref = await octokit.rest.git.getRef({
          owner,
          repo,
          ref: `heads/${branch}`,
        });
        const headCommitSha = ref.data.object.sha;
        const headCommit = await octokit.rest.git.getCommit({
          owner,
          repo,
          commit_sha: headCommitSha,
        });

        const treeEntries = await Promise.all(
          files.map(async file => {
            const content = await fs.readFile(file.absolutePath);
            const blob = await octokit.rest.git.createBlob({
              owner,
              repo,
              content: content.toString('base64'),
              encoding: 'base64',
            });
            return {
              path: file.path,
              mode: '100644' as const,
              type: 'blob' as const,
              sha: blob.data.sha,
            };
          }),
        );

        const newTree = await octokit.rest.git.createTree({
          owner,
          repo,
          base_tree: headCommit.data.tree.sha,
          tree: treeEntries,
        });
        const newCommit = await octokit.rest.git.createCommit({
          owner,
          repo,
          message: commitMessage,
          tree: newTree.data.sha,
          parents: [headCommitSha],
        });
        await octokit.rest.git.updateRef({
          owner,
          repo,
          ref: `heads/${branch}`,
          sha: newCommit.data.sha,
          force: false,
        });
        return newCommit.data.sha;
      };

      let commitSha: string;
      try {
        commitSha = await buildAndPushCommit();
      } catch (error) {
        // Retry once: updateRef rejects non-fast-forward updates when the
        // branch moved between reading HEAD and updating the ref.
        ctx.logger.warn(`Commit attempt failed (${error}), retrying once`);
        commitSha = await buildAndPushCommit();
      }

      ctx.output('commitHash', commitSha);
      ctx.output('repoContentsUrl', `https://${host}/${owner}/${repo}/tree/${branch}`);
    },
  });
}
