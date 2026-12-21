/** Use a Korean label only if the browser encodes it back to this exact domain.
 * Keep URL targets, port numbers, paths, queries and quotes unchanged. */
export function websiteDisplay(address: URL, ...names: (string | undefined)[]) {
  const path = address.pathname + address.search + address.hash;
  const suffix = path === '/' ? '' : path;
  const fallback = { host: address.host, name: '', suffix };
  const match = address.hostname.match(/^(www\.)?xn--[a-z0-9-]+(\.(?:com|net|org|kr|co\.kr|or\.kr))$/);
  if (!match || !/^https?:$/.test(address.protocol)) return fallback;
  for (const raw of names) {
    for (const part of (raw || '').split(/[|｜»]|\s+[-–—:]\s+/)) {
      const name = part.trim();
      if (!/^[가-힣][가-힣0-9]{1,27}$/.test(name)) continue;
      const hostname = (match[1] || '') + name + match[2];
      if (new URL('https://' + hostname).hostname === address.hostname) {
        return { name, suffix, host: hostname + (address.port ? ':' + address.port : '') };
      }
    }
  }
  return fallback;
}
