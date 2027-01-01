import { geocode, type Env } from './geocode.ts'

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === '/api/geocode') return geocode(request, env)
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
