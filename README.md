# ins-playground — Backstage + Skills Marketplace

A [Backstage](https://backstage.io) developer portal (v1.57) with:

- **Software catalog** with example entities and an `AiResource` entity (an AI skill modeled in the catalog)
- **Software templates** (under Create):
  - **Static Website** — scaffolds a static site repo on GitHub, ready for GitHub Pages
  - **Install Agent Skill from backstage.io** — installs a published [backstage.io agent skill](https://backstage.io/.well-known/skills) into this repo's `.claude/skills` directory
- **Skills Marketplace** (`/skills-marketplace`) — browse the skills published on backstage.io inside Backstage, download any of them as a zip in `.claude/skills` layout, or copy the [skills.sh](https://skills.sh) CLI command

## Requirements (macOS)

- **Node.js 24.15+ or 26.13+** (other versions, including 22, are rejected by the Backstage CLI).
  With Homebrew: `brew install node@24`, or use nvm/fnm and install Node 24.
- **Yarn 4 via Corepack** (the repo pins its own Yarn in `.yarnrc.yml`; you don't install Yarn globally):
  ```sh
  corepack enable
  ```
- **Xcode Command Line Tools** (only if native modules fail to build): `xcode-select --install`

## Setup

```sh
git clone https://github.com/skendis/ins-playground.git
cd ins-playground
yarn install
```

## Run

```sh
yarn start
```

Then open http://localhost:3000 and click **ENTER** to sign in as a guest.
The frontend runs on :3000 and the backend API on :7007. Data is stored in an
in-memory SQLite database, so everything resets on restart.

### Production build

```sh
yarn workspace app build   # outputs packages/app/dist
yarn workspace backend start
```

## Configuration

No configuration is needed to browse the catalog, the Skills Marketplace, or
the templates. Environment variables are only needed for templates that talk
to GitHub:

- `GITHUB_TOKEN` — a GitHub token with **Contents: Read and write** on this
  repository. Required to *run* the **Static Website** and **Install Agent
  Skill** templates (they create/push to GitHub repositories). Put it in your
  shell or an `app-config.local.yaml` (which is git-ignored):

  ```sh
  export GITHUB_TOKEN=github_pat_...
  yarn start
  ```

## Deploy to Render

The repo includes a [Render Blueprint](https://render.com/docs/blueprint-spec)
(`render.yaml`) and matching config (`app-config.render.yaml`) that run the
app as a single Node web service. The backend build it uses
(`yarn build:backend` + `node packages/backend`) is verified to boot and pass
its health check on this repo.

1. Fork/push this repo and in Render choose **New > Blueprint**, pointing at
   the repo. Render picks up `render.yaml` automatically.
2. When prompted, set the secret environment variables:
   - `GITHUB_TOKEN` — token with **Contents: Read and write** on this repo.
   - `INS_PASSWORD_HASH` — a bcrypt hash of the portal sign-in password
     (username `sergei`; generate with `npx bcryptjs-cli` or any bcrypt tool,
     never commit the password or hash).
   - `APP_CONFIG_app_baseUrl` and `APP_CONFIG_backend_baseUrl` — the
     service's public URL, e.g. `https://ins-playground-backstage.onrender.com`.
3. Deploy. Render builds with `yarn install --immutable && yarn tsc && yarn
   build:backend`, then unpacks the backend bundle (the same steps the
   Dockerfile uses), and starts `node packages/backend --config
   app-config.yaml --config app-config.render.yaml`, health-checked at
   `/.backstage/health/v1/readiness`.

Notes:

- **Security:** the local config signs you in as a guest. Backstage refuses
  guest sign-in in production unless a `dangerouslyAllowOutsideDevelopment`
  flag is set — never set it on a public URL. The deployed app signs in with
  the single-user `ins-password` provider
  (`packages/backend/src/modules/insPasswordAuth.ts`): bcrypt-verified
  credentials, throttling of failed attempts (5 per 10 minutes per IP), and
  an httpOnly session cookie. The **Install Agent Skill** template commits
  to this repository using `GITHUB_TOKEN`, so sign-in also gates repo write
  access.
- **State:** the Render config uses in-memory SQLite, so catalog contents and
  template task history reset on each deploy/restart; entities and templates
  re-register from config on boot. Add a managed Postgres and switch
  `app-config.render.yaml`'s `database` section if you want persistence.
- The **free plan** idles after inactivity, so the first request after a
  quiet period can take up to a minute.

## Tests

```sh
yarn tsc
yarn workspace @internal/backstage-plugin-skills-marketplace test
```
