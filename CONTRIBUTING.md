# Contributing to Lecture to Notes

Thank you for helping improve **Lecture to Notes**.

## Development Setup

1. Clone the repository and install dependencies:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to `.env.local` and configure any optional database, AI gateway, or S3 credentials you want to test locally.

3. Start the development server:

   ```bash
   pnpm dev
   ```

## Quality Checks

Before opening a pull request, verify TypeScript types and the Next.js production build:

```bash
pnpm typecheck
pnpm build
```

## Pull Request Guidelines

- Keep pull requests focused and concise.
- Document any new environment variables in `.env.example` and `README.md`.
- Preserve accessibility attributes (`aria-*`, semantic landmarks, keyboard navigation) across interactive components.
