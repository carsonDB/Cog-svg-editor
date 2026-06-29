# Cog SVG Editor

A compact browser-based SVG editor demo showing how [CogCore](https://github.com/carsonDB/CogCore) can inspect and edit SVG through a semantic application API.

The application is intentionally focused: users manage a small list of SVG documents, preview the selected document, and edit it through a CogCore chat agent. It is the first standalone open-source demo for the CogCore 0.3.x release line. It is a web application and is not published to npm.

![Cog SVG Editor workspace](./cog-svg-editor.png)

## Requirements

- Node.js 24 or newer
- pnpm 10.28.1 through Corepack
- A CogCore/OpenRouter relay, configured through **Settings / About** when it is not available at `/ai`

## Standalone setup

```bash
corepack enable
pnpm install
pnpm dev
```

The standalone repository installs the published `cog-core` package declared in `package.json`. The 0.3.x demo line expects `cog-core@^0.3.0`.

By default, chat sends model requests to `/ai`. Set `VITE_AI_URL` at build time or use **Settings / About** in the app to choose another CogCore relay. An optional relay credential can be stored in the current browser profile; for public deployments, prefer a server-side authenticated relay.

## Features

- Create blank SVG documents or import pasted text and local `.svg` files.
- Select, rename, delete, download, and locally persist documents.
- Preview only sanitized SVG with fit-friendly scaling and simple zoom controls.
- Inspect and edit supported objects through the semantic `SvgForAI` API.
- Work with groups, rectangles, circles, ellipses, lines, paths, and text without exposing raw DOM/XML operations.
- Delegate chat edits through `ChatAgent` → focused `WorkerAgent` → `CodeAgent` → generated `svg` API spec → CogCore sandbox.
- Validate the complete sandbox result and commit it atomically, so invalid or stale edits leave the previous SVG unchanged.

## Architecture

The host owns document state and passes a copy of the selected SVG into the sandbox. Generated code sees one semantic global, `svg`, backed by `SvgForAI`. The sandbox returns a complete candidate SVG; the host sanitizes and validates it again, checks that the selected source has not changed, and then performs one state update.

Generated API declarations and graph data live in `src/generated/api-specs/`. Regenerate them after changing `src/svg/svg.api.ts` or the semantic types:

```bash
pnpm build:api-specs
pnpm check:api-specs
```

## Commands

```bash
pnpm dev
pnpm test
pnpm build
pnpm build:api-specs
pnpm check:api-specs
pnpm preview
```

## MoBoard development

Inside the private MoBoard monorepo, the root pnpm override resolves `cog-core` to the sibling `cogCore/` source. The public application manifest remains unchanged and installable on its own.

Application code in this directory must stay self-contained. It must not import from private MoBoard sibling workspaces.

## Public repository release

The public repository target is `carsonDB/cog-svg-editor`. This directory should be mirrored with `git subtree` after the private monorepo changes are committed:

```bash
git subtree push --prefix svg-editor cog-svg-editor-public main
```

Before the first public push, run `pnpm test`, `pnpm build`, and `pnpm check:api-specs` in this directory, then verify a clean standalone clone installs `cog-core` from npm rather than a workspace link.

## Security boundary

Imported and generated SVG is sanitized before rendering. Scripts, inline event handlers, `javascript:` URLs, external resources, and `foreignObject` are rejected or removed. The semantic agent API intentionally exposes design operations rather than DOM, XML, selectors, or generic attributes.

## License

MIT
