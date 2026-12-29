// State and data of this screen.
// profile.json is produced by backend/etl/profile_schema.py straight from the
// warehouse -- row counts, null rates, distinct counts, ranges and sample rows
// are all measured, never typed in by hand. Swap the import for an API call
// once the backend exposes /schema.
import PROFILE from './profile.json';

export const initialState = { t: 'fact_sale', view: 'over', tab: 'columns' };

const DESC = {
  fact_sale: 'One row per invoice line. Every measure on this page sums from here.',
  dim_product: 'One row per stock code, with the description as it was typed on the invoice.',
  dim_customer: 'One row per customer number. 243,007 invoice lines carry no customer at all.',
  dim_date: 'One row per calendar day between the first and last invoice.',
  dim_country: 'The destination country written on the invoice.',
};

const COLOR = {
  fact_sale: '#c0673a', dim_product: '#3d6fb6', dim_customer: '#3c9465',
  dim_date: '#94559e', dim_country: '#a9a39d',
};

// Share of invoice lines by country -- the composition of the fact table.
const HUB_SLICES = [
  ['United Kingdom', 981330, 91.9, '#c0673a'],
  ['EIRE', 17866, 1.7, '#3d6fb6'],
  ['Germany', 17624, 1.7, '#3c9465'],
  ['France', 14330, 1.3, '#94559e'],
  ['Other, 39 countries', 36221, 3.4, '#ded7d1'],
];

const TYPE_LABEL = {
  integer: 'Integer', bigint: 'Integer', numeric: 'Decimal', text: 'Text',
  date: 'Date', 'timestamp without time zone': 'Timestamp', boolean: 'Flag',
};
const TYPE_COLOR = {
  Key: ['#f7efea', '#8f4a27'], Integer: ['#eef2f9', '#2f5690'], Decimal: ['#edf4f0', '#2f6046'],
  Text: ['#f7f7f6', '#75645a'], Date: ['#f3eef7', '#6b3f78'], Timestamp: ['#f3eef7', '#6b3f78'],
  Flag: ['#fdf3e8', '#8a5a1a'],
};

const compact = (n) =>
  n >= 1000000 ? `${(n / 1000000).toFixed(2)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`;

export function getValues(state, setState) {
  const { t, view, tab } = state;
  const names = Object.keys(PROFILE.tables);
  const maxRows = Math.max(...names.map((n) => PROFILE.tables[n].rows));
  const table = PROFILE.tables[t];

  const entry = (name) => {
    const info = PROFILE.tables[name];
    return {
      name,
      kind: info.kind,
      n: compact(info.rows),
      rows: info.rows,
      cols: info.columns.length,
      w: `${Math.max(3, Math.round((100 * Math.log10(info.rows + 1)) / Math.log10(maxRows)))}%`,
      dot: COLOR[name] || '#a9a39d',
      on: name === t,
      bg: name === t ? '#f7efea' : 'transparent',
      pick: () => setState({ t: name, view: 'detail' }),
    };
  };

  const columns = table.columns.map((c) => {
    const kind = c.fk || c.name.endsWith('_key') ? 'Key' : TYPE_LABEL[c.type] || 'Text';
    const [bg, fg] = TYPE_COLOR[kind] || TYPE_COLOR.Text;
    return {
      name: c.name,
      kind,
      bg,
      fg,
      fk: c.fk,
      hasFk: Boolean(c.fk),
      jump: c.fk ? () => setState({ t: c.fk, tab: 'columns' }) : undefined,
      nulls: c.null_pct === 0 ? 'none' : `${c.null_pct}%`,
      nullBad: c.null_pct > 0,
      nullWidth: `${Math.min(100, c.null_pct)}%`,
      distinct: c.distinct.toLocaleString('en-US'),
      range:
        c.min === undefined || c.min === null
          ? ''
          : `${String(c.min).slice(0, 19)} → ${String(c.max).slice(0, 19)}`,
      top: (c.top || []).map((v) => `${v.v} (${v.n.toLocaleString('en-US')})`).join(', '),
    };
  });

  const sampleCols = table.sample.length ? Object.keys(table.sample[0]) : [];

  return {
    isOver: view === 'over',
    isDetail: view === 'detail',
    openDetail: () => setState({ view: 'detail' }),
    closeDetail: () => setState({ view: 'over' }),

    hub: {
      name: 'fact_sale',
      rows: PROFILE.tables.fact_sale.rows.toLocaleString('en-US'),
      short: compact(PROFILE.tables.fact_sale.rows),
      slices: HUB_SLICES.map(([label, n, pct, color]) => ({
        label, pct, color, n: n.toLocaleString('en-US'),
      })),
    },
    spokes: names.filter((n) => n !== 'fact_sale').map(entry),
    facts: names.filter((n) => PROFILE.tables[n].kind === 'fact').map(entry),
    dims: names.filter((n) => PROFILE.tables[n].kind === 'dimension').map(entry),

    name: t,
    note: DESC[t] || '',
    kindLabel: table.kind === 'fact' ? 'Fact table' : 'Dimension table',
    rowsText: table.rows.toLocaleString('en-US'),
    ncols: table.columns.length,
    accent: COLOR[t] || '#a9a39d',

    tabs: [['columns', 'Columns'], ['sample', 'Sample rows'], ['profile', 'Profile']].map(
      ([key, label]) => ({
        label,
        on: tab === key,
        pick: () => setState({ tab: key }),
        bg: tab === key ? '#ffffff' : 'transparent',
        fg: tab === key ? '#1f1611' : '#75645a',
        sh: tab === key ? '0 1px 3px rgba(70,35,10,0.14)' : 'none',
      })
    ),
    isColumns: tab === 'columns',
    isSample: tab === 'sample',
    isProfile: tab === 'profile',

    columns,
    sampleCols,
    sampleRows: table.sample.map((row) =>
      sampleCols.map((key) => ({
        key,
        text: row[key] === null ? null : String(row[key]),
      }))
    ),
  };
}
