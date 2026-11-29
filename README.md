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

## Tests

```sh
yarn tsc
yarn workspace @internal/backstage-plugin-skills-marketplace test
```
