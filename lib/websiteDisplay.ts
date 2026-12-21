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

/** Replace only a round-tripped IDN host in the visible label. Never reserialize the path. */
export function diagnosticAddress(raw:string,titles:readonly (string|undefined)[]){
  const match=/^(https?:\/\/)((?:www\.)?xn--[^/?#@]+)(.*)$/i.exec(raw);
  if(!match)return raw;
  try {
    const address=new URL(raw);
    if(address.host!==match[2])return raw;
    const {host,name}=websiteDisplay(address,...titles);
    return name?match[1]+host+match[3]:raw;
  } catch {return raw;}
}
