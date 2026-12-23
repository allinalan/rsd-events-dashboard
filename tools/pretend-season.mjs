// A made-up start of a season, for the smoke check: the newest closed year Y, one month of Y+1 so far, and that same
// month on file for Y but not for any year before. It is what the page meets every February to April, and no real
// data.js looked like it until 2027. Only the figures already in data.js are used, cut to a share; nothing is saved.
export function pretendSeason(src) {
  const at = src.indexOf('{');
  const D = JSON.parse(src.slice(at).replace(/;\s*$/, '')), M = D.meta;
  const years = [...new Set(M.campaigns_available.map(c => +c.slice(0, 4)))].sort((a, b) => a - b);
  const last = years.filter(y => [1, 2, 3].every(n => M.campaigns_available.includes(`${y}-C${n}`))).pop();
  const now = last + 1, older = years.filter(y => y < last);
  const cut = (s, by) => s && s.cpo !== null ? { cpo: Math.round(s.cpo * by), orders: Math.round((s.orders || 0) * by), events: Math.round((s.events || 0) * by) } : { cpo: null, orders: null, events: null };
  const part = (c, by) => ({ buckets: Object.fromEntries(Object.entries(c.buckets).filter(([b]) => b !== 'Non-Event CPO').map(([b, s]) => [b, cut(s, by)])), total_event: cut(c.total_event, by), source: 'rep-pass' });
  for (const r of Object.values(D.reps)) {
    for (const k of ['campaigns', 'c1', 'c1_total_event', 'c1_total_sales', 'fy_total_sales', 'standings_ytd', 'shifts']) if (r[k]) for (const y of Object.keys(r[k])) if (+y >= now) delete r[k][y];
    delete r.so_far; delete r.so_far_totals;
    const c1 = r.campaigns && r.campaigns[last] && r.campaigns[last][1];
    if (c1 && c1.total_event && c1.total_event.cpo) r.so_far = { [last]: part(c1, 0.2), [now]: part(c1, 0.25) };
  }
  M.campaigns_available = M.campaigns_available.filter(c => +c.slice(0, 4) <= last);
  M.latest_campaign = { ...M.latest_campaign, year: last, campaign: 3 };
  M.years = [...years.filter(y => y <= last), now];
  M.pending_individual_total_sales = [];
  M.so_far = { year: now, campaign: 1, through: `${now}-01`, start: `${now}-01-01`, end: `${now}-01-31`, months: 'Jan', years: [last, now], pulled_at: `${now}-02-11T09:00:00-07:00`, total_sales: false, totals_years: [] };
  const sum = y => M.master_list.reduce((a, n) => a + ((((D.reps[n] || {}).so_far || {})[y] || {}).total_event || { cpo: 0 }).cpo, 0);
  return { js: `${src.slice(0, at)}${JSON.stringify(D)};\n`, now, last, older, event: { [now]: sum(now), [last]: sum(last) } };
}
