/**
 * Loads audio files and keeps them in two caches:
 * - Cache Storage (persists across visits, so samples download once per browser)
 * - in memory as decoded AudioBuffers (switching instruments back and forth is instant)
 *
 * Bump CACHE_NAME to force everyone to re-download.
 */
const CACHE_NAME = "instrument-samples-v1"

const decoded = new Map<string, Promise<AudioBuffer>>()

export function loadSample(context: BaseAudioContext, url: string): Promise<AudioBuffer> {
    let buffer = decoded.get(url)
    if (!buffer) {
        buffer = fetchCached(url).then(data => context.decodeAudioData(data))
        // Don't remember failures, so the next attempt retries
        buffer.catch(() => decoded.delete(url))
        decoded.set(url, buffer)
    }
    return buffer
}

async function fetchCached(url: string): Promise<ArrayBuffer> {
    // Cache Storage only exists in secure contexts (https or localhost)
    const cache = "caches" in globalThis
        ? await caches.open(CACHE_NAME).catch(() => undefined)
        : undefined

    const hit = await cache?.match(url)
    if (hit)
        return hit.arrayBuffer()

    const response = await fetch(url)
    if (!response.ok)
        throw new Error(`${response.status} ${response.statusText}: ${url}`)
    await cache?.put(url, response.clone()).catch(() => undefined) // e.g. storage quota, not fatal
    return response.arrayBuffer()
}
