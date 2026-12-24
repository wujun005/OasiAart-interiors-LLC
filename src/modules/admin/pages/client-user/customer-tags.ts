export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 64;

type CustomerTags = {
  tags: string[];
  error?: 'duplicate' | 'tooLong' | 'tooMany';
};

// The endpoint replaces the full list. Include an unfinished last entry on Save.
export function prepareCustomerTags(tags: string[], draft = ''): CustomerTags {
  const values = tags.map(tag => tag.trim()).filter(Boolean);
  const extra = draft.trim();
  if (extra) values.push(extra);
  if (values.some(tag => tag.length > MAX_TAG_LENGTH)) return { tags, error: 'tooLong' };
  if (new Set(values).size !== values.length) return { tags, error: 'duplicate' };
  if (values.length > MAX_TAGS) return { tags, error: 'tooMany' };
  return { tags: values };
}
