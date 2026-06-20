import { installSingleEntrySandboxWorker } from 'cog-core/sandbox'

installSingleEntrySandboxWorker(
  'svg',
  async () => await import('../svg/svg.api'),
  async () => await import('../generated/api-specs/svg.json'),
)
