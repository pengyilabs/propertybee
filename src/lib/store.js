// Data layer backed by Supabase (Postgres + Storage).
// Every function is async and keeps the shape the pages already expect.
// Rows carry `payload` jsonb for the long tail of listing fields; company_id
// scopes every query, and RLS enforces it server-side.
import { supabase } from './supabase.js';

export const COMPANY_ID = 'c-propertybee';

export const PET_POLICIES = ['yes', 'no', 'restricted'];
export const DEAL_MODES = ['owner_100', 'split_50', 'fixed'];
export const POST_STATUSES = ['draft', 'planned', 'published'];
export const AMENITIES = ['pool', 'gym', 'guest_parking', 'lobby', 'football', 'tennis', 'event_room', 'bbq'];
export const AGENT_ROLES = ['owner', 'agent'];

// ---------------------------------------------------------------- session ---

let ctxPromise = null;

// Resolves the signed-in user to their company membership once per session.
export function getContext() {
  if (!ctxPromise) {
    ctxPromise = (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;
      const { data, error } = await supabase
        .from('team_members')
        .select('id, company_id, role, display_name')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error || !data) return null;
      return {
        userId: user.id,
        email: user.email,
        memberId: data.id,
        companyId: data.company_id,
        role: data.role,
        displayName: data.display_name,
      };
    })();
  }
  return ctxPromise;
}

export function resetContext() {
  ctxPromise = null;
  agentsCache = null;
}

// ------------------------------------------------------------- utilities ---

const listeners = new Set();

function emit() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (e) {}
  });
  try {
    window.dispatchEvent(new Event('pp-listings-change'));
  } catch (e) {}
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const today = () => new Date().toISOString().slice(0, 10);

function randomId(prefix) {
  const rand = Math.random().toString(36).slice(2, 8);
  return prefix + Date.now().toString(36) + rand;
}

function normalize(item) {
  const photos =
    Array.isArray(item.photos) && item.photos.length ? item.photos.slice() : item.image ? [item.image] : [];
  const cover = photos.indexOf(item.cover) >= 0 ? item.cover : photos[0] || '';
  const petPolicy =
    ['yes', 'no', 'restricted'].indexOf(item.petPolicy) >= 0
      ? item.petPolicy
      : item.petsAllowed === false
        ? 'no'
        : 'yes';
  return Object.assign({}, item, {
    companyId: item.companyId || COMPANY_ID,
    country: item.country || '',
    propertyType: item.propertyType || '',
    unitNumber: item.unitNumber || '',
    buildingId: item.buildingId || '',
    agentIds: Array.isArray(item.agentIds) ? item.agentIds.slice() : [],
    parking: Object.assign({ count: 0, type: 'none' }, item.parking || {}),
    furnishedLevel: item.furnishedLevel || 'none',
    petPolicy,
    petsAllowed: petPolicy !== 'no',
    dealTerms: Object.assign(
      { mode: 'owner_100', amount: 0, currency: item.currency || 'USD' },
      ['owner_100', 'split_50', 'fixed'].indexOf(item.dealTerms?.mode) >= 0 ? item.dealTerms : {}
    ),
    isOwnerProperty: !!item.isOwnerProperty,
    photos,
    cover,
    image: cover,
    videos: Array.isArray(item.videos) ? item.videos.slice() : [],
    currency: item.currency || 'CNY',
    ownerName: item.ownerName || '',
    ownerPhone: item.ownerPhone || '',
    notes: item.notes || '',
  });
}

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

function dataUrlToBlob(dataUrl) {
  const comma = dataUrl.indexOf(',');
  const head = dataUrl.slice(0, comma);
  const mime = (/data:([^;]+)/.exec(head) || [])[1] || 'application/octet-stream';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { blob: new Blob([bytes], { type: mime }), mime };
}

// Phone photos arrive at 4-8 MB; resizing keeps us inside the free 1 GB quota
// without a visible quality loss at the sizes the app renders.
function compressImage(dataUrl, maxSide = 1600, quality = 0.82) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch (e) {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function uploadBlob(blob, mime, folder) {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  const ext = EXT_BY_MIME[mime] || 'bin';
  const path = `${ctx.companyId}/${folder}/${randomId('m-')}.${ext}`;
  const { error } = await supabase.storage.from('media').upload(path, blob, { contentType: mime });
  if (error) throw error;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

// Accepts data URLs (fresh picks) or already-hosted paths (seed data, gallery
// reuse) and returns hosted URLs for everything that needed uploading.
async function uploadMediaList(list, folder, { compress } = {}) {
  const out = [];
  for (const entry of list || []) {
    if (typeof entry !== 'string' || entry.startsWith('data:') === false) {
      if (entry) out.push(entry);
      continue;
    }
    const source = compress ? await compressImage(entry) : entry;
    const { blob, mime } = dataUrlToBlob(source);
    out.push(await uploadBlob(blob, mime, folder));
  }
  return out;
}

// Used by the listing form to upload a picked video before the listing exists.
export async function uploadVideo(file) {
  const mime = file.type || 'video/mp4';
  return uploadBlob(file, mime, 'drafts');
}

// -------------------------------------------------------------- companies ---

export async function getCompany() {
  const ctx = await getContext();
  if (!ctx) return null;
  const { data, error } = await supabase
    .from('companies')
    .select('id, name, name_zh, logo_url, phone, wechat, city, country, currency')
    .eq('id', ctx.companyId)
    .maybeSingle();
  if (error) {
    console.error('companies', error);
    return null;
  }
  return data;
}

// ------------------------------------------------------------ templates ---

// Saved caption briefs. Design/layout choice stays client-side; only the
// writing instructions are shared across the company.
export async function listTextTemplates() {
  const ctx = await getContext();
  if (!ctx) return [];
  const { data, error } = await supabase
    .from('text_templates')
    .select('id, name, channel, body')
    .eq('company_id', ctx.companyId)
    .order('created_at', { ascending: true });
  if (error) {
    console.error('text_templates', error);
    return [];
  }
  return data || [];
}

export async function createTextTemplate({ name, channel, body }) {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  const id = randomId('tt-');
  const { error } = await supabase.from('text_templates').insert({
    id,
    company_id: ctx.companyId,
    name,
    channel: channel || null,
    body,
    created_by: ctx.userId,
  });
  if (error) throw error;
  return { id, name, channel: channel || null, body };
}

export async function deleteTextTemplate(id) {
  const { error } = await supabase.from('text_templates').delete().eq('id', id);
  if (error) throw error;
}

// -------------------------------------------------------------- listings ---

function rowToListing(row) {
  const payload = row.payload || {};
  return normalize(
    Object.assign({}, payload, {
      id: row.id,
      status: row.status || payload.status,
      type: row.type || payload.type,
      price: row.price ?? payload.price,
      currency: row.currency || payload.currency,
      agentIds: (row.listing_agents || []).map((link) => link.member_id),
      updatedAt: payload.updatedAt || (row.updated_at ? row.updated_at.slice(0, 10) : today()),
    })
  );
}

function listingPayload(item) {
  const payload = Object.assign({}, item);
  delete payload.id;
  delete payload.companyId;
  delete payload.agentIds;
  return payload;
}

export async function listListings(filter) {
  const ctx = await getContext();
  if (!ctx) return [];
  const { data, error } = await supabase
    .from('listings')
    .select('id, status, type, price, currency, payload, updated_at, listing_agents(member_id)')
    .order('updated_at', { ascending: false });
  if (error) {
    console.error('listings', error);
    return [];
  }
  let items = data.map(rowToListing);
  if (filter) {
    const { status, type, q, country, agentId, buildingId } = filter;
    if (status && status !== 'all') items = items.filter((i) => i.status === status);
    // 'both' matches either side of the sale/rent filter.
    if (type && type !== 'all') items = items.filter((i) => i.type === type || i.type === 'both');
    if (country && country !== 'all') items = items.filter((i) => i.country === country);
    if (buildingId) items = items.filter((i) => i.buildingId === buildingId);
    if (agentId) items = items.filter((i) => i.agentIds.indexOf(agentId) >= 0);
    if (q) {
      const needle = q.toLowerCase();
      const buildingName = {};
      (await listBuildings()).forEach((b) => {
        buildingName[b.id] = b.name;
      });
      items = items.filter((i) =>
        (
          i.title +
          ' ' +
          i.location +
          ' ' +
          i.agent +
          ' ' +
          i.unitNumber +
          ' ' +
          i.notes +
          ' ' +
          (buildingName[i.buildingId] || '')
        )
          .toLowerCase()
          .includes(needle)
      );
    }
  }
  return items;
}

export async function getListing(id) {
  const ctx = await getContext();
  if (!ctx) return null;
  const { data, error } = await supabase
    .from('listings')
    .select('id, status, type, price, currency, payload, updated_at, listing_agents(member_id)')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return rowToListing(data);
}

async function syncListingAgents(listingId, agentIds) {
  await supabase.from('listing_agents').delete().eq('listing_id', listingId);
  const ids = (agentIds || []).filter(Boolean);
  if (!ids.length) return;
  await supabase
    .from('listing_agents')
    .insert(ids.map((memberId) => ({ listing_id: listingId, member_id: memberId })));
}

export async function createListing(data) {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  const id = randomId('l-');
  const photos = await uploadMediaList(data.photos, id, { compress: true });
  const videos = await uploadMediaList(data.videos, id);
  const item = normalize(Object.assign({}, data, { id, photos, videos, updatedAt: today() }));

  const { error } = await supabase.from('listings').insert({
    id,
    company_id: ctx.companyId,
    created_by: ctx.memberId,
    status: item.status,
    type: item.type,
    price: Number(item.price) || 0,
    currency: item.currency,
    payload: listingPayload(item),
  });
  if (error) throw error;
  await syncListingAgents(id, item.agentIds);
  emit();
  return item;
}

export async function updateListing(id, patch) {
  const current = await getListing(id);
  if (!current) return null;
  const merged = Object.assign({}, current, patch);
  const photos = await uploadMediaList(merged.photos, id, { compress: true });
  const videos = await uploadMediaList(merged.videos, id);
  const item = normalize(Object.assign({}, merged, { photos, videos, updatedAt: today() }));

  const { error } = await supabase
    .from('listings')
    .update({
      status: item.status,
      type: item.type,
      price: Number(item.price) || 0,
      currency: item.currency,
      payload: listingPayload(item),
    })
    .eq('id', id);
  if (error) throw error;
  await syncListingAgents(id, item.agentIds);
  emit();
  return item;
}

export async function deleteListing(id) {
  const { error } = await supabase.from('listings').delete().eq('id', id);
  if (error) throw error;
  emit();
}

export async function getStats() {
  const items = await listListings();
  const sold = items.filter((i) => i.status === 'sold');
  const active = items.filter((i) => i.status === 'active');
  return {
    total: items.length,
    active: active.length,
    pending: items.filter((i) => i.status === 'pending').length,
    sold: sold.length,
    rented: items.filter((i) => i.status === 'rented').length,
    otherAgent: items.filter((i) => i.status === 'other_agent').length,
    forSale: items.filter((i) => i.type === 'sale' || i.type === 'both').length,
    forRent: items.filter((i) => i.type === 'rent' || i.type === 'both').length,
    totalValue: items.reduce((sum, i) => sum + (Number(i.price) || 0), 0),
    soldValue: sold.reduce((sum, i) => sum + (Number(i.price) || 0), 0),
    avgPrice: items.length ? Math.round(items.reduce((sum, i) => sum + (Number(i.price) || 0), 0) / items.length) : 0,
  };
}

const CURRENCY_SYMBOLS = { CNY: '¥', USD: '$', EUR: '€', CAD: 'C$' };

export function formatPrice(n, currency) {
  const code = CURRENCY_SYMBOLS[currency] ? currency : 'CNY';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 0,
    }).format(Number(n) || 0);
  } catch (e) {
    return (CURRENCY_SYMBOLS[code] || '¥') + Number(n || 0).toLocaleString('en-US');
  }
}

// ----------------------------------------------------------------- posts ---

function normalizePost(p) {
  const platforms =
    Array.isArray(p.platforms) && p.platforms.length ? p.platforms.slice() : p.platform ? [p.platform] : ['Facebook'];
  return Object.assign({}, p, {
    companyId: p.companyId || COMPANY_ID,
    listingId: p.listingId || '',
    platforms,
    platform: platforms[0],
    status: ['draft', 'planned', 'published'].indexOf(p.status) >= 0 ? p.status : 'draft',
    destinations: Array.isArray(p.destinations) ? p.destinations.slice() : [],
    createdByAgentId: p.createdByAgentId || '',
    generation: Object.assign({ mode: 'single', engine: 'template' }, p.generation || {}),
    editedText: !!p.editedText,
    publishedAt: p.publishedAt || null,
    images: Array.isArray(p.images) ? p.images.slice() : [],
    hashtags: p.hashtags || '',
  });
}

function rowToPost(row) {
  const payload = row.payload || {};
  return normalizePost(
    Object.assign({}, payload, {
      id: row.id,
      listingId: row.listing_id || payload.listingId,
      status: row.status || payload.status,
      createdByAgentId: row.author_member_id || payload.createdByAgentId,
    })
  );
}

function postPayload(post) {
  const payload = Object.assign({}, post);
  delete payload.id;
  delete payload.companyId;
  delete payload.createdByAgentId;
  return payload;
}

export async function listPosts(filter) {
  const { data, error } = await supabase
    .from('posts')
    .select('id, listing_id, author_member_id, status, payload, created_at')
    .order('created_at', { ascending: false });
  if (error) {
    console.error('posts', error);
    return [];
  }
  let items = data.map(rowToPost);
  if (filter) {
    const { listingId, status, agentId } = filter;
    if (listingId) items = items.filter((p) => p.listingId === listingId);
    if (status && status !== 'all') items = items.filter((p) => p.status === status);
    if (agentId) items = items.filter((p) => p.createdByAgentId === agentId);
  }
  return items;
}

export async function createPost(data) {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  const id = randomId('p-');
  const images = await uploadMediaList(data.images, id, { compress: true });
  const item = normalizePost(
    Object.assign({}, data, {
      id,
      images,
      date: data.date || today(),
      createdAt: new Date().toISOString(),
    })
  );

  const { error } = await supabase.from('posts').insert({
    id,
    company_id: ctx.companyId,
    listing_id: item.listingId || null,
    author_member_id: ctx.memberId,
    status: item.status,
    payload: postPayload(item),
  });
  if (error) throw error;
  emit();
  return item;
}

export async function updatePost(id, patch) {
  const { data: row, error: readError } = await supabase
    .from('posts')
    .select('id, listing_id, author_member_id, status, payload, created_at')
    .eq('id', id)
    .maybeSingle();
  if (readError || !row) return null;
  const merged = Object.assign(rowToPost(row), patch);
  const images = await uploadMediaList(merged.images, id, { compress: true });
  const item = normalizePost(Object.assign({}, merged, { images }));

  const { error } = await supabase
    .from('posts')
    .update({
      listing_id: item.listingId || null,
      status: item.status,
      payload: postPayload(item),
    })
    .eq('id', id);
  if (error) throw error;
  emit();
  return item;
}

export async function deletePost(id) {
  const { error } = await supabase.from('posts').delete().eq('id', id);
  if (error) throw error;
  emit();
}

// ---------------------------------------------------------------- agents ---

let agentsCache = null;

function rowToAgent(row) {
  return {
    id: row.id,
    name: row.display_name || '',
    phone: row.phone || '',
    email: row.email || '',
    role: row.role || 'agent',
    userId: row.user_id || null,
  };
}

export async function listAgents() {
  const { data, error } = await supabase
    .from('team_members')
    .select('id, display_name, phone, email, role, user_id')
    .order('created_at', { ascending: true });
  if (error) {
    console.error('team_members', error);
    return [];
  }
  agentsCache = data.map(rowToAgent);
  return agentsCache;
}

export async function createAgent(data) {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  const row = {
    id: randomId('m-'),
    company_id: ctx.companyId,
    display_name: (data.name || '').trim(),
    phone: (data.phone || '').trim(),
    email: (data.email || '').trim(),
    role: AGENT_ROLES.indexOf(data.role) >= 0 ? data.role : 'agent',
  };
  const { error } = await supabase.from('team_members').insert(row);
  if (error) throw error;
  emit();
  return rowToAgent(row);
}

export async function updateAgent(id, patch) {
  const { data: current } = await supabase
    .from('team_members')
    .select('id, display_name, phone, email, role')
    .eq('id', id)
    .maybeSingle();
  if (!current) return null;
  const next = {
    display_name: (patch.name ?? current.display_name ?? '').trim(),
    phone: (patch.phone ?? current.phone ?? '').trim(),
    email: (patch.email ?? current.email ?? '').trim(),
    role: AGENT_ROLES.indexOf(patch.role) >= 0 ? patch.role : current.role || 'agent',
  };
  const { error } = await supabase.from('team_members').update(next).eq('id', id);
  if (error) throw error;
  emit();
  return rowToAgent(Object.assign({}, current, next));
}

export async function deleteAgent(id) {
  const { error } = await supabase.from('team_members').delete().eq('id', id);
  if (error) throw error;
  emit();
}

// Denormalizes agentIds[] into the legacy `agent` display string.
export function agentDisplayNames(agentIds) {
  if (!agentIds || !agentIds.length) return '';
  if (!agentsCache) return '';
  return agentIds
    .map((id) => (agentsCache.find((a) => a.id === id) || {}).name || '')
    .filter(Boolean)
    .join(', ');
}

// ------------------------------------------------------------- buildings ---

function normalizeBuilding(b) {
  return Object.assign({}, b, {
    companyId: b.companyId || COMPANY_ID,
    city: b.city || '',
    country: b.country || '',
    address: b.address || '',
    amenities: Array.isArray(b.amenities) ? b.amenities.filter((a) => AMENITIES.indexOf(a) >= 0) : [],
    photos: Array.isArray(b.photos)
      ? b.photos.map((p) =>
          typeof p === 'string' ? { src: p, label: '' } : { src: p.src || '', label: p.label || '' }
        )
      : [],
    notes: b.notes || '',
  });
}

function rowToBuilding(row) {
  return normalizeBuilding(Object.assign({}, row.payload || {}, { id: row.id }));
}

export async function listBuildings() {
  const { data, error } = await supabase
    .from('buildings')
    .select('id, payload, updated_at')
    .order('updated_at', { ascending: false });
  if (error) {
    console.error('buildings', error);
    return [];
  }
  return data.map(rowToBuilding);
}

export async function getBuilding(id) {
  const { data, error } = await supabase.from('buildings').select('id, payload').eq('id', id).maybeSingle();
  if (error || !data) return null;
  return rowToBuilding(data);
}

export async function createBuilding(data) {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  const id = randomId('b-');
  const item = normalizeBuilding(
    Object.assign({}, data, { id, photos: data.photos, updatedAt: today() })
  );
  const payload = Object.assign({}, item);
  delete payload.id;
  delete payload.companyId;
  const { error } = await supabase
    .from('buildings')
    .insert({ id, company_id: ctx.companyId, payload });
  if (error) throw error;
  emit();
  return item;
}

export async function updateBuilding(id, patch) {
  const current = await getBuilding(id);
  if (!current) return null;
  const item = normalizeBuilding(Object.assign({}, current, patch, { updatedAt: today() }));
  const payload = Object.assign({}, item);
  delete payload.id;
  delete payload.companyId;
  const { error } = await supabase.from('buildings').update({ payload }).eq('id', id);
  if (error) throw error;
  emit();
  return item;
}

export async function deleteBuilding(id) {
  const { error } = await supabase.from('buildings').delete().eq('id', id);
  if (error) throw error;
  emit();
}

// Destinations stay local: they are publishing endpoints, not company data,
// and the publish flow that consumes them is still to come.
const DESTINATIONS_KEY = 'pp-destinations';

const DESTINATIONS_SEED = [
  { id: 'd-1', companyId: COMPANY_ID, platform: 'facebook', city: 'Curridabat', name: 'Curridabat Rentals & Sales' },
  { id: 'd-2', companyId: COMPANY_ID, platform: 'facebook', city: 'San José', name: 'San José Real Estate CR' },
  { id: 'd-3', companyId: COMPANY_ID, platform: 'facebook', city: 'Toronto', name: 'Toronto Downtown Condos' },
];

function normalizeDestination(d) {
  return Object.assign({}, d, {
    companyId: d.companyId || COMPANY_ID,
    platform: d.platform || 'facebook',
    city: d.city || '',
    name: d.name || '',
  });
}

function loadDestinations() {
  try {
    const raw = localStorage.getItem(DESTINATIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(normalizeDestination);
    }
  } catch (e) {}
  persistDestinations(DESTINATIONS_SEED.map(normalizeDestination));
  return DESTINATIONS_SEED.map(normalizeDestination);
}

function persistDestinations(list) {
  try {
    localStorage.setItem(DESTINATIONS_KEY, JSON.stringify(list));
  } catch (e) {}
}

export async function listDestinations(filter) {
  let items = loadDestinations();
  if (filter) {
    if (filter.city) items = items.filter((d) => d.city === filter.city);
    if (filter.platform) items = items.filter((d) => d.platform === filter.platform);
  }
  return items;
}

export async function createDestination(data) {
  const items = loadDestinations();
  const item = normalizeDestination(Object.assign({}, data, { id: randomId('d-') }));
  items.push(item);
  persistDestinations(items);
  emit();
  return item;
}

export async function deleteDestination(id) {
  persistDestinations(loadDestinations().filter((d) => d.id !== id));
  emit();
}

// Settings hold the LLM key used for post generation. It must not live in a
// table other agents can read, so it stays in this browser's storage.
const SETTINGS_KEY = 'pp-settings';

const SETTINGS_DEFAULT = {
  companyId: COMPANY_ID,
  llm: {
    provider: 'mimo',
    apiKey: '',
    model: 'mimo-v2.6-flash',
    baseUrl: 'https://api.xiaomimimo.com/v1',
    enabled: true,
  },
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return Object.assign({}, SETTINGS_DEFAULT, parsed, {
          llm: Object.assign({}, SETTINGS_DEFAULT.llm, parsed.llm || {}),
        });
      }
    }
  } catch (e) {}
  return Object.assign({}, SETTINGS_DEFAULT, { llm: Object.assign({}, SETTINGS_DEFAULT.llm) });
}

export async function getSettings() {
  return loadSettings();
}

export async function updateSettings(patch) {
  const next = Object.assign(loadSettings(), patch, {
    llm: Object.assign(loadSettings().llm, patch.llm || {}),
  });
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch (e) {}
  return next;
}
