# Contributing to Graph.rs(a)

Thank you for your interest in contributing to **Graph.rs(a)**! Every contribution—whether it is a bug fix, new curriculum exercise, translation improvement, or documentation update—is welcome.

## Ways to Contribute

- **Report bugs** using the [Bug Report template](.github/ISSUE_TEMPLATE/bug_report.yml).
- **Suggest features or math topics** via the [Feature Request template](.github/ISSUE_TEMPLATE/feature_request.yml) or [GitHub Discussions](https://github.com/Lukas-eft/GraphRS_app/discussions).
- **Submit Pull Requests** for code, UI, exercises, or documentation improvements.

## Development Workflow

1. Fork the repository and create a new branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies and start the dev server:
   ```bash
   npm install
   cp .env.example .env
   npm run dev
   ```
3. Before opening a PR, verify that TypeScript compilation and the production build pass:
   ```bash
   npm run build
   ```
4. Open a Pull Request against `main` and fill out the PR template.

## Guidelines

- Keep PRs focused and reasonably scoped.
- Follow the existing TypeScript, React, and Tailwind CSS conventions.
- Test UI changes on mobile screen sizes as well as Dark and Light Mode.
- Never commit API keys, tokens, or `.env` files.
