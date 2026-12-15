// Only terminal test events count. Test output and diagnostics are not passes.
import { basename } from 'node:path'

export default async function* report(events) {
  for await (const { type, data } of events) {
    if (type !== 'test:pass' && type !== 'test:fail') continue
    const error = data.details?.error
    const detail = error?.cause ?? error
    yield JSON.stringify({
      file: basename(data.file || '').replace(/\.test\.mjs$/, ''),
      name: data.name,
      status: data.skip || data.todo ? 'skip' : error || type === 'test:fail' ? 'fail' : 'pass',
      error: String(detail?.stack || detail || data.skip || data.todo || '').slice(0, 1800),
    }) + '\n'
  }
}
