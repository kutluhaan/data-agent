// One source for colour, spacing and type, so a panel on the board and a message
// in the thread are not quietly two different designs.
//
// Everything here follows two rules that came out of looking up how dense data UI
// is actually built, rather than from taste:
//
//   Spacing is an 8px grid with 4px and 12px half-steps. Nothing is 3px, 5px, 7px
//   or 14px any more -- those were the reason the page looked unsettled: every
//   gap was slightly different from every other gap for no reason.
//
//   The type scale is tight, 11 to 20, and hierarchy comes from weight and colour
//   rather than size. In a 320px column there is no room for a 24px heading, so
//   size alone runs out almost immediately. The one exception is a reported figure,
//   which is the whole point of a stat card and is allowed to be large.
//
// The palette is the template's own -- warm near-black on white, a rust accent --
// not a new one. Only the soft tints are added, because a tinted background is the
// cheapest way to say "this is a different speaker" without drawing a border.

export const color = {
  ink: '#1f1611',        // headings, figures, anything being read closely
  body: '#453a31',       // ordinary prose
  muted: '#75645a',      // labels, metadata, anything secondary
  faint: '#9b8c82',      // placeholder, disabled

  line: '#e8e6e3',       // default border
  lineStrong: '#d6d3cf', // axis, divider that has to carry weight
  wash: '#f7f7f6',       // code blocks, inactive track
  surface: '#ffffff',

  rust: '#ad5a30',       // the accent: primary action, the user's own voice
  rustWash: '#fdf6f1',
  blue: '#3d6fb6',       // data: bars, lines, the path a run took
  blueWash: '#eff3f9',
  teal: '#00756a',       // passed, answered
  red: '#b23a48',        // failed, blocked
  redWash: '#fdf4f5',
};

// 8px grid. Written as numbers so they can be composed: space.md * 2.
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
const px = (n) => `${n}px`;
export const gap = {
  xs: px(space.xs), sm: px(space.sm), md: px(space.md),
  lg: px(space.lg), xl: px(space.xl), xxl: px(space.xxl),
};

export const radius = { sm: '6px', md: '8px', lg: '10px', pill: '999px' };

// Tabular numerals everywhere a number sits in a column, so digits line up and a
// changing figure does not make the row twitch.
const tnum = { fontVariantNumeric: 'tabular-nums' };

export const text = {
  meta: { fontSize: '11px', lineHeight: 1.45, color: color.muted },
  metaNum: { fontSize: '11px', lineHeight: 1.45, color: color.muted, ...tnum },
  body: { fontSize: '13px', lineHeight: 1.55, color: color.body },
  bodyInk: { fontSize: '13px', lineHeight: 1.55, color: color.ink },
  strong: { fontSize: '13px', lineHeight: 1.55, color: color.ink, fontWeight: 600 },
  title: { fontSize: '15px', lineHeight: 1.4, color: color.ink, fontWeight: 600 },
  page: { fontSize: '20px', lineHeight: 1.3, color: color.ink, fontWeight: 600, letterSpacing: '-0.02em' },
  figure: { fontSize: '30px', lineHeight: 1.1, color: color.ink, fontWeight: 600, letterSpacing: '-0.02em', ...tnum },
  num: tnum,
};

export const card = {
  background: color.surface,
  border: `1px solid ${color.line}`,
  borderRadius: radius.lg,
  minWidth: 0,
};

// 16px inside a card, 24px once it has room. Anything larger wastes the space the
// data is supposed to occupy.
export const pad = { tight: `${gap.sm} ${gap.md}`, body: gap.lg, roomy: gap.xl };

export const code = {
  margin: 0,
  background: color.wash,
  borderRadius: radius.md,
  padding: `${gap.sm} ${gap.md}`,
  overflowX: 'auto',
  fontSize: '11.5px',
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  color: color.body,
};

export const button = {
  primary: {
    border: `1px solid ${color.rust}`,
    background: color.rust,
    color: color.surface,
    borderRadius: radius.md,
    padding: `${gap.sm} ${gap.lg}`,
    fontWeight: 600,
    cursor: 'pointer',
  },
  quiet: {
    border: `1px solid ${color.line}`,
    background: color.surface,
    color: color.ink,
    borderRadius: radius.md,
    padding: `${gap.xs} ${gap.md}`,
    cursor: 'pointer',
  },
  pill: {
    border: `1px solid ${color.line}`,
    background: color.surface,
    color: color.body,
    borderRadius: radius.pill,
    padding: `${gap.xs} ${gap.md}`,
    fontSize: '12px',
    textAlign: 'left',
    cursor: 'pointer',
  },
  link: {
    border: 0,
    background: 'transparent',
    padding: 0,
    color: '#8f4a27',
    fontSize: '11px',
    fontWeight: 500,
    cursor: 'pointer',
  },
  disabled: {
    border: `1px solid ${color.line}`,
    background: color.surface,
    color: color.faint,
    cursor: 'default',
  },
};

// A header row that sits on top of a card: title left, metadata right, one divider.
export const cardHead = {
  display: 'flex',
  alignItems: 'center',
  gap: gap.sm,
  padding: pad.tight,
  borderBottom: `1px solid ${color.line}`,
};

export const truncate = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
