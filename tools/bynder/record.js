const escapePointer = (key) => key.replaceAll('~', '~0').replaceAll('/', '~1');

export function valueAt(json, pointer) {
  return pointer.slice(1).split('/').reduce((value, key) => value?.[key.replaceAll('~1', '/').replaceAll('~0', '~')], json);
}

export function recordMode(capabilities, actions) {
  return capabilities.liveData === 1 && capabilities.setValue === 1
    && typeof actions.subscribeLiveData === 'function' && typeof actions.setValue === 'function';
}

export function imageFields(schema) {
  const fields = [];
  function visit(node, pointer, title, readonly = false) {
    if (!node || readonly || node.readOnly || node.type === 'array') return;
    const props = node.properties;
    if (!props) return;
    if (props.src?.type === 'string' && (!props.alt || props.alt.type === 'string')) {
      if (!props.src.readOnly && !props.alt?.readOnly) fields.push({ pointer, title, kind: 'asset' });
      return;
    }
    Object.entries(props).forEach(([key, child]) => {
      const next = `${pointer}/${escapePointer(key)}`;
      const label = child.title || key;
      if (child.type === 'string' && !child.readOnly && !child.enum) {
        const candidates = Object.keys(props).filter((name) => {
          const alt = props[name];
          return name !== key && alt.type === 'string' && !alt.readOnly && !alt.enum;
        });
        const altKey = candidates.find((name) => [`${key}Alt`, `${key}AltText`, `${key}_alt`].includes(name))
          || candidates.find((name) => /alt(?:ernative)?\s*(?:text)?/i.test(props[name].title || '')
            && /image|photo|picture/i.test(label) && Object.values(props)
            .filter((prop) => /image|photo|picture/i.test(prop.title || '') && !/alt/i.test(prop.title || '')).length === 1);
        const url = child.format === 'uri' || child.format === 'url'
          || /https|image|photo|picture/i.test(`${child.pattern || ''} ${label}`);
        if (url && altKey) {
          fields.push({
            pointer: next, altPointer: `${pointer}/${escapePointer(altKey)}`, title: title ? `${title} / ${label}` : label, kind: 'string',
          });
        }
      } else visit(child, next, title ? `${title} / ${label}` : label, node.readOnly);
    });
  }
  visit(schema.properties?.data || schema, '/data', '');
  return fields;
}

export function selectedImageField(fields, pointer, fallback = '') {
  return fields.find((field) => pointer === field.pointer || pointer === field.altPointer
    || (field.kind === 'asset' && pointer?.startsWith(`${field.pointer}/`)))
    || fields.find((field) => field.pointer === fallback)
    || (fields.length === 1 ? fields[0] : null);
}

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
};

/** Helix 5 sites keep a schema as an HTML document with the JSON in its first <code>. */
export function schemaFromHtml(html) {
  const code = /<code[^>]*>([\s\S]*?)<\/code>/i.exec(String(html))?.[1];
  if (code === undefined) throw new Error('The record schema is invalid.');
  const text = code.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name) => {
    if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? match;
    return String.fromCodePoint(name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
  });
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('The record schema is invalid.');
  }
}

export async function loadRecordSchema(context, token, schemaName, actions, fetchImpl = fetch) {
  const site = context.site || context.repo;
  if (!context.org || !site || !schemaName || /[/\\]/.test(schemaName)) {
    throw new Error('The record has no valid site or schema name.');
  }
  const base = `https://admin.da.live/source/${encodeURIComponent(context.org)}/${encodeURIComponent(site)}/.da/forms/schemas/`;
  const read = async (url) => {
    const response = typeof actions.daFetch === 'function'
      ? await actions.daFetch(url)
      : await fetchImpl(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!response.ok) {
      const error = new Error(`Could not read the record schema (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return url.endsWith('.html') ? schemaFromHtml(await response.text()) : response.json();
  };
  const documents = new Map();
  let rootUrl = `${base}${encodeURIComponent(schemaName)}.json`;
  let root;
  let legacy = false;
  try {
    root = await read(rootUrl);
  } catch (error) {
    if (error.status !== 404) throw error;
    rootUrl = `${base}${encodeURIComponent(schemaName)}.html`;
    root = await read(rootUrl);
    legacy = true;
  }
  documents.set(rootUrl, root);
  async function resolve(node, url, trail = []) {
    if (!node || typeof node !== 'object') return node;
    let resolved = node;
    if (node.$ref) {
      const ref = new URL(node.$ref, url);
      if (![new URL(base).origin, 'https://headless.adobe.net'].includes(ref.origin)) {
        throw new Error('The record schema references an unsupported host.');
      }
      const id = ref.href;
      if (trail.includes(id)) throw new Error('Recursive image schemas are not supported.');
      const fragment = ref.hash;
      ref.hash = '';
      if (!documents.has(ref.href)) {
        const response = ref.origin === new URL(base).origin
          ? await read(ref.href) : await fetchImpl(ref.href);
        if (response?.ok === false) throw new Error(`Could not read an image schema (${response.status}).`);
        documents.set(ref.href, typeof response?.json === 'function' ? await response.json() : response);
      }
      const doc = documents.get(ref.href);
      const target = fragment ? valueAt(doc, decodeURIComponent(fragment.slice(1))) : doc;
      if (!target) throw new Error('The record schema has an unresolved reference.');
      resolved = { ...await resolve(target, ref.href, [...trail, id]), ...node };
      delete resolved.$ref;
      return resolve(resolved, ref.href, [...trail, id]);
    }
    if (resolved.properties) {
      const entries = await Promise.all(Object.entries(resolved.properties)
        .map(async ([key, child]) => [key, await resolve(child, url, trail)]));
      resolved = { ...resolved, properties: Object.fromEntries(entries) };
    }
    return resolved;
  }
  // A Helix 5 schema describes the data fields at its top level, without metadata and data.
  return resolve(legacy ? root : root.properties?.data || root, rootUrl);
}

export function imageWrites(field, json, placed) {
  return field.kind === 'asset'
    ? [{ pointer: field.pointer, value: { src: placed.src, alt: placed.alt }, expected: valueAt(json, field.pointer) }]
    : [
      { pointer: field.pointer, value: placed.src, expected: valueAt(json, field.pointer) },
      { pointer: field.altPointer, value: placed.alt, expected: valueAt(json, field.altPointer) },
    ];
}

export async function writeImage(actions, writes, path) {
  for (let index = 0; index < writes.length; index += 1) {
    const { pointer, value, expected } = writes[index];
    // The alt write depends on the URL write; stop before another field on failure.
    // eslint-disable-next-line no-await-in-loop
    const result = await actions.setValue(pointer, value, { expected, path });
    if (!result?.ok) return { ...result, ok: false, applied: index, pending: writes.slice(index) };
  }
  return { ok: true };
}
