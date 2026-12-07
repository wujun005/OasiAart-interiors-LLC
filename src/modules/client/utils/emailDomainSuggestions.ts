const commonDomains = ['gmail.com', '163.com', 'qq.com', 'outlook.com'];

export function suggestEmailAddresses(value: string): string[] {
  const match = /^([^\s@]+)@([a-z0-9.-]*)$/i.exec(value.trim());
  if (!match) return [];

  const [, local = '', partialDomain = ''] = match;
  const prefix = partialDomain.toLowerCase();
  if (commonDomains.includes(prefix)) return [];
  return commonDomains.filter(domain => domain.startsWith(prefix)).map(domain => `${local}@${domain}`);
}
