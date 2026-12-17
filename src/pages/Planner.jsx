import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLang } from '../lib/i18n.jsx';
import { listListings, createPost, updatePost, listTextTemplates, createTextTemplate, deleteTextTemplate } from '../lib/store.js';
import { generatePostText, MAX_POSTS_PER_LISTING } from '../lib/generate.js';
import './Planner.css';

const PLATFORMS = [
  { id: 'Facebook', key: 'platform_fb', color: '#1877F2', glyph: 'f' },
  { id: 'wx', key: 'platform_wx', color: '#07C160', glyph: 'W' },
  { id: 'wxch', key: 'platform_wxch', color: '#FF6B2C', glyph: 'W' },
  { id: 'Instagram', key: 'platform_ig', color: '#E1306C', glyph: 'ig' },
];

const DESIGNS = [
  { id: 'image', key: 'pl_design_feed', media: 'image' },
  { id: 'carousel', key: 'pl_design_carousel', media: 'carousel' },
  { id: 'video', key: 'pl_design_video', media: 'video' },
];

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

function monthCells(y, m) {
  const cells = [];
  const firstDow = new Date(y, m, 1).getDay();
  const prevLast = new Date(y, m, 0).getDate();
  for (let i = firstDow - 1; i >= 0; i--) {
    const d = new Date(y, m - 1, prevLast - i);
    cells.push({ iso: iso(d), day: d.getDate(), inMonth: false });
  }
  const days = new Date(y, m + 1, 0).getDate();
  for (let d = 1; d <= days; d++) cells.push({ iso: iso(new Date(y, m, d)), day: d, inMonth: true });
  let next = 1;
  while (cells.length % 7 !== 0) {
    const d = new Date(y, m + 1, next++);
    cells.push({ iso: iso(d), day: d.getDate(), inMonth: false });
  }
  return cells;
}

// Spreads `total` posts evenly across the usable days, cycling listings and
// channels so no single one dominates the batch.
function buildPlan({ listings, channels, total, start, end, skipWeekends }) {
  if (!listings.length || !channels.length || !start || !end || total < 1) return [];
  const days = [];
  const last = parseISO(end);
  for (let d = parseISO(start); d <= last; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    if (skipWeekends && (dow === 0 || dow === 6)) continue;
    days.push(iso(d));
  }
  if (!days.length) return [];
  const plan = [];
  for (let i = 0; i < total; i++) {
    const slot = total === 1 ? 0 : Math.round((i * (days.length - 1)) / (total - 1));
    plan.push({
      listingId: listings[i % listings.length].id,
      channel: channels[i % channels.length],
      date: days[Math.min(slot, days.length - 1)],
    });
  }
  return plan;
}

export default function Planner() {
  const { t } = useLang();
  const navigate = useNavigate();

  const [listings, setListings] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selected, setSelected] = useState([]);
  const [total, setTotal] = useState(8);
  const [channels, setChannels] = useState(['Facebook']);
  const [templateId, setTemplateId] = useState('');
  const [design, setDesign] = useState('image');
  const [start, setStart] = useState(() => iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [end, setEnd] = useState(() => iso(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)));
  const [skipWeekends, setSkipWeekends] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() };
  });

  const [tplOpen, setTplOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplBody, setTplBody] = useState('');

  const [phase, setPhase] = useState('idle');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [failures, setFailures] = useState(0);

  useEffect(() => {
    document.title = t('pl_page_title');
  }, [t]);

  useEffect(() => {
    let alive = true;
    Promise.all([listListings(), listTextTemplates()]).then(([ls, ts]) => {
      if (!alive) return;
      setListings(ls);
      setTemplates(ts);
      if (ts.length) setTemplateId(ts[0].id);
    });
    return () => {
      alive = false;
    };
  }, []);

  const chosen = useMemo(() => listings.filter((l) => selected.indexOf(l.id) >= 0), [listings, selected]);
  const plan = useMemo(
    () => buildPlan({ listings: chosen, channels, total, start, end, skipWeekends }),
    [chosen, channels, total, start, end, skipWeekends]
  );
  const byDate = useMemo(() => {
    const map = new Map();
    plan.forEach((p) => {
      if (!map.has(p.date)) map.set(p.date, []);
      map.get(p.date).push(p);
    });
    return map;
  }, [plan]);

  const cells = useMemo(() => monthCells(cursor.y, cursor.m), [cursor]);
  const byId = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const monthLabel = new Date(cursor.y, cursor.m, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const perListing = chosen.length ? Math.max(1, Math.round(total / chosen.length)) : 0;
  const ready = chosen.length > 0 && channels.length > 0 && plan.length > 0 && phase === 'idle';

  function toggleListing(id) {
    setSelected((cur) => (cur.indexOf(id) >= 0 ? cur.filter((x) => x !== id) : cur.concat(id)));
  }
  function toggleChannel(id) {
    setChannels((cur) => (cur.indexOf(id) >= 0 ? cur.filter((x) => x !== id) : cur.concat(id)));
  }

  async function saveTemplate() {
    if (!tplName.trim() || !tplBody.trim()) return;
    const created = await createTextTemplate({ name: tplName.trim(), body: tplBody.trim() });
    setTemplates((cur) => cur.concat(created));
    setTemplateId(created.id);
    setTplName('');
    setTplBody('');
    setTplOpen(false);
  }

  async function removeTemplate(id) {
    await deleteTextTemplate(id);
    setTemplates((cur) => cur.filter((x) => x.id !== id));
    if (templateId === id) setTemplateId('');
  }

  async function handleCreate() {
    if (!ready) return;
    setPhase('creating');
    setFailures(0);
    setProgress({ done: 0, total: plan.length });
    const media = DESIGNS.find((d) => d.id === design)?.media || 'image';
    const tpl = templates.find((x) => x.id === templateId);

    // Drafts first, so the calendar fills immediately.
    const made = [];
    for (let i = 0; i < plan.length; i++) {
      const slot = plan[i];
      const listing = byId.get(slot.listingId);
      try {
        const post = await createPost({
          listingId: listing.id,
          listingTitle: listing.title,
          title: '',
          text: '',
          images: (listing.photos || []).slice(0, 4),
          media,
          platforms: [slot.channel],
          status: 'draft',
          date: slot.date,
          generation: { mode: 'batch', engine: 'pending' },
        });
        made.push({ post, listing });
      } catch (e) {
        setFailures((n) => n + 1);
      }
      setProgress({ done: i + 1, total: plan.length });
    }

    // Then write the copy, one at a time to stay inside rate limits.
    setPhase('writing');
    setProgress({ done: 0, total: made.length });
    for (let i = 0; i < made.length; i++) {
      const { post, listing } = made[i];
      try {
        const out = await generatePostText(listing, {
          platforms: post.platforms,
          templateBody: tpl ? tpl.body : '',
          t,
        });
        await updatePost(post.id, {
          title: out.title || '',
          text: out.text || '',
          hashtags: out.hashtags || '',
          generation: { mode: 'batch', engine: out.engine },
        });
      } catch (e) {
        setFailures((n) => n + 1);
      }
      setProgress({ done: i + 1, total: made.length });
    }

    setPhase('idle');
    navigate('/feed');
  }

  const busy = phase !== 'idle';

  return (
    <div className="pl-page">
      <header className="pl-head">
        <div>
          <Link to="/feed" className="pl-back">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            {t('pl_back')}
          </Link>
          <h1 className="pl-title">{t('pl_title')}</h1>
          <p className="pl-sub">{t('pl_sub')}</p>
        </div>
        <div className="pl-head-actions">
          {phase === 'creating' ? (
            <span className="pl-progress">
              {t('pl_creating', { done: progress.done, total: progress.total })}
            </span>
          ) : null}
          {phase === 'writing' ? (
            <span className="pl-progress">
              {t('pl_writing', { done: progress.done, total: progress.total })}
            </span>
          ) : null}
          <button type="button" className="pl-cta" onClick={handleCreate} disabled={!ready}>
            {t('pl_create')}
          </button>
        </div>
      </header>

      <div className="pl-body">
        <aside className="pl-rail">
          <section className="pl-sec">
            <div className="pl-sec-head">
              <h2 className="pl-sec-title">{t('pl_section_listings')}</h2>
              <span className="pl-sec-count">{t('pl_selected', { n: chosen.length })}</span>
            </div>
            <div className="pl-sec-actions">
              <button type="button" onClick={() => setSelected(listings.map((l) => l.id))}>
                {t('pl_pick_all')}
              </button>
              <button type="button" onClick={() => setSelected([])}>
                {t('pl_clear')}
              </button>
            </div>
            <div className="pl-list">
              {listings.map((l) => (
                <label key={l.id} className={'pl-row' + (selected.indexOf(l.id) >= 0 ? ' pl-row-on' : '')}>
                  <input
                    type="checkbox"
                    checked={selected.indexOf(l.id) >= 0}
                    onChange={() => toggleListing(l.id)}
                  />
                  <span className="pl-row-thumb" style={{ backgroundImage: `url(${l.cover})` }} />
                  <span className="pl-row-main">
                    <span className="pl-row-title">{l.title}</span>
                    <span className="pl-row-meta">{l.location}</span>
                  </span>
                </label>
              ))}
              {!listings.length ? <p className="pl-muted">{t('pl_none_selected')}</p> : null}
            </div>
          </section>

          <section className="pl-sec">
            <h2 className="pl-sec-title">{t('pl_section_volume')}</h2>
            <div className="pl-inline">
              <label className="pl-label" htmlFor="pl-total">
                {t('pl_total')}
              </label>
              <input
                id="pl-total"
                type="number"
                min="1"
                max={MAX_POSTS_PER_LISTING * Math.max(1, chosen.length)}
                className="pl-num"
                value={total}
                onChange={(e) => setTotal(Math.max(1, Math.min(120, Number(e.target.value) || 1)))}
              />
            </div>
            <p className="pl-muted">{t('pl_total_hint', { n: perListing })}</p>
          </section>

          <section className="pl-sec">
            <h2 className="pl-sec-title">{t('pl_section_channels')}</h2>
            <div className="pl-chans">
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={'pl-chan' + (channels.indexOf(p.id) >= 0 ? ' pl-chan-on' : '')}
                  aria-pressed={channels.indexOf(p.id) >= 0}
                  onClick={() => toggleChannel(p.id)}
                >
                  <span className="pl-chan-dot" style={{ background: p.color }}>
                    {p.glyph}
                  </span>
                  {t(p.key)}
                </button>
              ))}
            </div>
          </section>

          <section className="pl-sec">
            <div className="pl-sec-head">
              <h2 className="pl-sec-title">{t('pl_section_text')}</h2>
              <button type="button" className="pl-link" onClick={() => setTplOpen((v) => !v)}>
                {t('pl_template_new')}
              </button>
            </div>
            {templates.length ? (
              <select className="pl-select" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
                <option value="">—</option>
              </select>
            ) : (
              <p className="pl-muted">{t('pl_templates_none')}</p>
            )}
            {templateId ? (
              <div className="pl-tpl-body">
                <p>{templates.find((x) => x.id === templateId)?.body}</p>
                <button type="button" className="pl-link pl-danger" onClick={() => removeTemplate(templateId)}>
                  {t('pl_template_delete')}
                </button>
              </div>
            ) : null}

            {tplOpen ? (
              <div className="pl-tpl-form">
                <input
                  className="pl-input"
                  placeholder={t('pl_template_name')}
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                />
                <textarea
                  className="pl-textarea"
                  placeholder={t('pl_template_body_ph')}
                  value={tplBody}
                  onChange={(e) => setTplBody(e.target.value)}
                  rows={4}
                />
                <div className="pl-inline">
                  <button type="button" className="pl-btn" onClick={saveTemplate}>
                    {t('pl_template_save')}
                  </button>
                  <button type="button" className="pl-link" onClick={() => setTplOpen(false)}>
                    {t('pl_template_cancel')}
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <section className="pl-sec">
            <h2 className="pl-sec-title">{t('pl_section_design')}</h2>
            <div className="pl-designs">
              {DESIGNS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={'pl-design' + (design === d.id ? ' pl-design-on' : '')}
                  aria-pressed={design === d.id}
                  onClick={() => setDesign(d.id)}
                >
                  {t(d.key)}
                </button>
              ))}
            </div>
          </section>

          <section className="pl-sec">
            <h2 className="pl-sec-title">{t('pl_section_schedule')}</h2>
            <div className="pl-dates">
              <label className="pl-label" htmlFor="pl-from">
                {t('pl_from')}
                <input id="pl-from" type="date" className="pl-input" value={start} onChange={(e) => setStart(e.target.value)} />
              </label>
              <label className="pl-label" htmlFor="pl-to">
                {t('pl_to')}
                <input id="pl-to" type="date" className="pl-input" value={end} onChange={(e) => setEnd(e.target.value)} />
              </label>
            </div>
            <label className="pl-check">
              <input type="checkbox" checked={skipWeekends} onChange={(e) => setSkipWeekends(e.target.checked)} />
              {t('pl_skip_weekends')}
            </label>
          </section>

          <div className="pl-rail-foot">
            <span className="pl-summary">{t('pl_will_create', { n: plan.length })}</span>
            {failures ? <span className="pl-fail">{t('pl_errors', { n: failures })}</span> : null}
            <button type="button" className="pl-cta pl-cta-wide" onClick={handleCreate} disabled={!ready}>
              {t('pl_create')}
            </button>
          </div>
        </aside>

        <main className="pl-canvas">
          <div className="pl-month">
            <button
              type="button"
              className="pl-nav"
              aria-label={t('af_prev_month')}
              onClick={() => setCursor((c) => ({ y: c.m === 0 ? c.y - 1 : c.y, m: c.m === 0 ? 11 : c.m - 1 }))}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <span className="pl-month-label">{monthLabel}</span>
            <button
              type="button"
              className="pl-nav"
              aria-label={t('af_next_month')}
              onClick={() => setCursor((c) => ({ y: c.m === 11 ? c.y + 1 : c.y, m: c.m === 11 ? 0 : c.m + 1 }))}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          <div className="pl-cal" aria-label={t('pl_calendar_label')}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="pl-cal-wd">
                {d}
              </div>
            ))}
            {cells.map((cell) => (
              <div key={cell.iso} className={'pl-cal-cell' + (cell.inMonth ? '' : ' pl-other')}>
                <span className="pl-cal-day">{cell.day}</span>
                {(byDate.get(cell.iso) || []).map((slot, i) => {
                  const l = byId.get(slot.listingId);
                  const p = PLATFORMS.find((x) => x.id === slot.channel);
                  return (
                    <div key={i} className="pl-ghost">
                      <span className="pl-ghost-thumb" style={{ backgroundImage: `url(${l?.cover})` }} />
                      <span className="pl-ghost-main">
                        <span className="pl-ghost-title">{l?.title}</span>
                        <span className="pl-ghost-meta">
                          <span className="pl-ghost-dot" style={{ background: p?.color }} />
                          {t(p ? p.key : '')}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {!plan.length ? <p className="pl-empty">{t('pl_preview_empty')}</p> : null}
        </main>
      </div>
    </div>
  );
}
