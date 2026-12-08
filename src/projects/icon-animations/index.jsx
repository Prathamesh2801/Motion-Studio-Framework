import React, { useId, useState } from 'react';
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  Easing,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

/**
 * Icon animations redrawn from raw-assets/*.png. Each SVG uses the source
 * PNG's pixel space as its viewBox, so coordinates were measured straight off
 * the originals. Backgrounds stay transparent — render as ProRes 4444.
 */
export const ICON_DURATION = 120; // 4s @ 30fps

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.inOut(Easing.cubic);

/** 0→1 over [start, start + length]. */
const progress = (frame, start, length, easing = ease) =>
  interpolate(frame, [start, start + length], [0, 1], { ...clamp, easing });

/** Stroke draw-on for a path with pathLength={1}. */
const drawn = (p) => ({ strokeDasharray: 1, strokeDashoffset: 1 - p });

// SVG ids are document-global; a unique prefix keeps several instances on one
// page (e.g. a sprite sheet) from all using the first instance's mask.
const useUid = () => useId().replace(/:/g, '');

/**
 * SVG <image> that holds the frame until the picture has loaded. Remotion only
 * waits for media it knows about (e.g. <Img>), not raw SVG images — without
 * this a frame can be captured before the PNG arrives and come out blank.
 */
const SvgImage = (props) => {
  const [handle] = useState(() => delayRender(`Loading ${props.href}`));
  return (
    <image
      {...props}
      onLoad={() => continueRender(handle)}
      onError={() => cancelRender(new Error(`Could not load ${props.href}`))}
    />
  );
};

const usePop = (start, config = { damping: 12, stiffness: 160 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - start, fps, config });
};

const Stage = ({ viewBox, shadow = true, children }) => (
  <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
    <svg
      viewBox={viewBox}
      style={{
        width: '78%',
        height: '78%',
        overflow: 'visible',
        filter: shadow ? 'drop-shadow(0 6px 10px rgba(0,0,0,0.35))' : undefined,
      }}
    >
      {children}
    </svg>
  </AbsoluteFill>
);

/* ── 1. Cloud, then the slash cuts through it ───────────────────────────── */

// Starts and ends inside the slash's gap, so the path's seam is never visible.
const CLOUD =
  'M 148 247 L 100 247 A 57 57 0 1 1 122.2 137.5 A 88 88 0 1 1 297.6 140 A 57 57 0 1 1 325 247 Z';
const SLASH = { x1: 357, y1: 46, x2: 59, y2: 332 };
// Unit normal to the slash — the two halves drift apart along it after the cut.
const N = { x: 0.693, y: 0.722 };
const INNER_DOTS = [
  [128.5, 189, 10.5], [201, 124.5, 10], [297, 196, 9.5], [174, 155.5, 9.3],
  [161.5, 172.5, 8.7], [252, 197, 8.3], [284, 167, 7],
];
const RAIN = [[161, 300.5], [221, 289], [267.5, 302], [316, 288]];

const Dot = ({ cx, cy, r, start, drop = 0 }) => {
  const s = usePop(start);
  return <circle cx={cx} cy={cy - drop * (1 - s)} r={r * Math.max(0, s)} opacity={Math.min(1, s * 2)} />;
};

export const CloudSlash = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const outline = progress(frame, 0, 30);
  const cut = progress(frame, 50, 16, Easing.out(Easing.cubic));
  const split = usePop(64, { damping: 10, stiffness: 120 }) * 4;

  // The slash and the gap it leaves grow together from the top-right end.
  const slashLine = (props) => (
    <line {...SLASH} pathLength={1} style={drawn(cut)} {...props} />
  );

  const cloud = (
    <g fill="white">
      <path d={CLOUD} pathLength={1} fill="none" stroke="white" strokeWidth={20} style={drawn(outline)} />
      {INNER_DOTS.map(([cx, cy, r], i) => (
        <Dot key={i} cx={cx} cy={cy} r={r} start={18 + i * 3} />
      ))}
      {RAIN.map(([cx, cy], i) => (
        <Dot key={i} cx={cx} cy={cy} r={10.5} start={30 + i * 4} drop={14} />
      ))}
    </g>
  );

  return (
    <Stage viewBox="0 0 414 383">
      <defs>
        <mask id={`${u}cut`} maskUnits="userSpaceOnUse" x="-50" y="-50" width="514" height="483">
          <rect x="-50" y="-50" width="514" height="483" fill="white" />
          {slashLine({ stroke: 'black', strokeWidth: 48 })}
        </mask>
        {/* Half-planes either side of the slash line (y = 46 - 0.96(x - 357)). */}
        <clipPath id={`${u}A`}><polygon points="-600,965 1004,-575 -600,-600" /></clipPath>
        <clipPath id={`${u}B`}><polygon points="-600,965 1004,-575 1004,1272 -600,1272" /></clipPath>
      </defs>
      <g mask={`url(#${u}cut)`}>
        <g clipPath={`url(#${u}A)`} transform={`translate(${-N.x * split} ${-N.y * split})`}>{cloud}</g>
        <g clipPath={`url(#${u}B)`} transform={`translate(${N.x * split} ${N.y * split})`}>{cloud}</g>
      </g>
      {slashLine({ stroke: 'white', strokeWidth: 20 })}
    </Stage>
  );
};

/* ── 2. Vials, then ✕ and ✓ ─────────────────────────────────────────────── */

const Badge = ({ cx, cy, start, colors, children }) => {
  const s = usePop(start);
  const id = `${useUid()}badge`;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${Math.max(0, s)})`}>
      <defs>
        <radialGradient id={id} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor={colors[0]} />
          <stop offset="100%" stopColor={colors[1]} />
        </radialGradient>
      </defs>
      <circle r={57} fill={`url(#${id})`} style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.35))' }} />
      <g fill="none" stroke="white" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </g>
    </g>
  );
};

export const VialsVerdict = () => {
  const frame = useCurrentFrame();
  const enter = progress(frame, 0, 20, Easing.out(Easing.cubic));
  const x1 = progress(frame, 36, 8);
  const x2 = progress(frame, 42, 8);
  const tick = progress(frame, 70, 12);

  return (
    <Stage viewBox="0 0 426 377" shadow={false}>
      <SvgImage
        href={staticFile('projects/icon-animations/vials.png')}
        width={426}
        height={377}
        opacity={enter}
        transform={`translate(0 ${20 * (1 - enter)})`}
      />
      <Badge cx={141.5} cy={314} start={30} colors={['#ff4a4a', '#c80b0b']}>
        <path d="M -22 -22 L 22 22" pathLength={1} style={drawn(x1)} />
        <path d="M 22 -22 L -22 22" pathLength={1} style={drawn(x2)} />
      </Badge>
      <Badge cx={365} cy={311.5} start={64} colors={['#3fd14b', '#11891c']}>
        <path d="M -27 2 L -9 20 L 27 -19" pathLength={1} style={drawn(tick)} />
      </Badge>
    </Stage>
  );
};

/* ── 3. Bars grow, then the arrow ───────────────────────────────────────── */

const BASELINE = 334;
const BARS = [
  { x: 41, w: 67, top: 250, start: 0 },
  { x: 143, w: 67, top: 195, start: 8 },
  { x: 244, w: 65, top: 116, start: 16 },
];
// Tapered shaft, traced from the source: upper edge out, lower edge back.
const SHAFT =
  'M 14 219 L 40 209 L 60 199 L 80 188 L 100 176 L 120 163 L 140 149 L 160 134 L 180 116 ' +
  'L 200 96 L 225 68 L 252 40 L 278 63 L 260 76 L 250 87 L 240 98 L 230 107 L 220 116 ' +
  'L 200 133 L 180 148 L 160 161 L 140 173 L 120 184 L 100 193 L 80 201 L 60 208 L 40 215 L 20 221 Z';
const SPINE = 'M 8 220 L 60 203 L 100 184 L 140 161 L 180 132 L 210 104 L 240 74 L 272 46';
const HEAD = 'M 216 21 L 284 4 L 307 76 L 277 61 Z';

export const ChartArrow = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const shaft = progress(frame, 36, 28, Easing.inOut(Easing.quad));
  const head = usePop(60, { damping: 11, stiffness: 180 });

  return (
    <Stage viewBox="0 0 340 355">
      <defs>
        <mask id={`${u}shaft`} maskUnits="userSpaceOnUse" x="-20" y="-20" width="380" height="395">
          <path d={SPINE} pathLength={1} fill="none" stroke="white" strokeWidth={70} style={drawn(shaft)} />
        </mask>
      </defs>
      <g fill="white">
        {BARS.map(({ x, w, top, start }, i) => {
          const h = (BASELINE - top) * usePop(start, { damping: 14, stiffness: 110 });
          return <rect key={i} x={x} y={BASELINE - h} width={w} height={Math.max(0, h)} />;
        })}
        <path d={SHAFT} mask={`url(#${u}shaft)`} />
        {/* The head grows out of its base, where the shaft enters it. */}
        <g transform={`translate(265 50) scale(${Math.max(0, head)}) translate(-265 -50)`}>
          <path d={HEAD} />
        </g>
      </g>
    </Stage>
  );
};

/* ── 4. Document, then the verified seal ────────────────────────────────── */

const DOC =
  'M 704 299 L 397 299 A 58 58 0 0 0 339 357 L 339 831 A 58 58 0 0 0 397 889 ' +
  'L 805 889 A 58 58 0 0 0 862.5 831 L 862.5 471 Z';
const FOLD = 'M 703.5 299 L 703.5 471.5 L 862.5 471.5';
const DOC_LINES = [[434.5, 622], [535, 697], [631.5, 607], [734, 556]]; // y, right end
const SEAL = { cx: 769, cy: 786.5, r: 161 };
const DOC_TICK = 'M 695 784 L 753 843 L 852 737';

/** Draw-on that also hides the round-cap dot a zero-length dash leaves behind. */
const drawnRound = (p) => ({ ...drawn(p), opacity: p > 0 ? 1 : 0 });

export const DocVerified = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const outline = progress(frame, 0, 30);
  const fold = progress(frame, 24, 12);
  const seal = Math.max(0, usePop(64));
  const ring = progress(frame, 64, 18);
  const tick = progress(frame, 78, 12);
  const stroke = { fill: 'none', stroke: 'white', strokeWidth: 38, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const around = (s) => `translate(${SEAL.cx} ${SEAL.cy}) scale(${s}) translate(${-SEAL.cx} ${-SEAL.cy})`;

  return (
    <Stage viewBox="290 250 690 750">
      <defs>
        {/* The seal hides the page beneath it as it grows — never before it exists. */}
        <mask id={`${u}seal`} maskUnits="userSpaceOnUse" x="250" y="200" width="800" height="850">
          <rect x="250" y="200" width="800" height="850" fill="white" />
          <circle cx={SEAL.cx} cy={SEAL.cy} r={145 * seal} fill="black" />
        </mask>
      </defs>
      <g mask={`url(#${u}seal)`} {...stroke}>
        <path d={DOC} pathLength={1} style={drawnRound(outline)} />
        <path d={FOLD} pathLength={1} style={drawnRound(fold)} />
        {DOC_LINES.map(([y, x2], i) => (
          <path
            key={i}
            d={`M 429 ${y} L ${x2} ${y}`}
            pathLength={1}
            style={drawnRound(progress(frame, 34 + i * 6, 12))}
          />
        ))}
      </g>
      <g {...stroke} transform={around(seal)}>
        <circle
          cx={SEAL.cx}
          cy={SEAL.cy}
          r={SEAL.r}
          strokeWidth={37}
          pathLength={1}
          transform={`rotate(-90 ${SEAL.cx} ${SEAL.cy})`}
          style={drawnRound(ring)}
        />
        <path d={DOC_TICK} pathLength={1} style={drawnRound(tick)} />
      </g>
    </Stage>
  );
};

/* ── 5. Neon cylinder, right angle, 90 ──────────────────────────────────── */

const NEON = '#7fd6ff';
const CYL = { cx: 538, rx: 462, top: 148.5, topRy: 106, bottom: 997, bottomRy: 89 };
const L = CYL.cx - CYL.rx;
const R = CYL.cx + CYL.rx;
const ellipse = (cy, ry) => `M ${L} ${cy} A ${CYL.rx} ${ry} 0 1 1 ${R} ${cy} A ${CYL.rx} ${ry} 0 1 1 ${L} ${cy}`;
const BODY =
  `M ${L} ${CYL.top} L ${L} ${CYL.bottom} A ${CYL.rx} ${CYL.bottomRy} 0 0 0 ${R} ${CYL.bottom} ` +
  `L ${R} ${CYL.top} A ${CYL.rx} ${CYL.topRy} 0 0 1 ${L} ${CYL.top} Z`;
// Dashed quarter-arc of the right-angle marker, centred on its corner.
const ARC_C = { x: 1010, y: 1019, r: 170 };
const arcPoint = (deg) => {
  const t = (deg * Math.PI) / 180;
  return `${ARC_C.x + ARC_C.r * Math.cos(t)} ${ARC_C.y + ARC_C.r * Math.sin(t)}`;
};
const ANGLE_ARC = `M ${arcPoint(-80)} A ${ARC_C.r} ${ARC_C.r} 0 0 1 ${arcPoint(-3)}`;

export const Cylinder90 = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const rims = progress(frame, 0, 26);
  const sides = progress(frame, 10, 22);
  const glass = progress(frame, 24, 20);
  const marker = progress(frame, 40, 16);
  const foot = progress(frame, 54, 10);
  const notch = progress(frame, 60, 6);
  const arc = progress(frame, 62, 18);
  const label = Math.max(0, usePop(66));
  const count = Math.round(90 * progress(frame, 66, 30, Easing.out(Easing.cubic)));
  const neon = {
    fill: 'none',
    stroke: NEON,
    strokeWidth: 9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    filter: `url(#${u}glow)`,
  };

  return (
    <Stage viewBox="40 0 1320 1124" shadow={false}>
      <defs>
        <filter id={`${u}glow`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" result="near" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="18" result="far" />
          <feMerge>
            <feMergeNode in="far" />
            <feMergeNode in="near" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={`${u}body`} x1="0" x2="1">
          <stop offset="0" stopColor={NEON} stopOpacity="0.45" />
          {/* the glass highlight down the inside of the left wall */}
          <stop offset="0.07" stopColor="#e6f7ff" stopOpacity="0.7" />
          <stop offset="0.18" stopColor={NEON} stopOpacity="0.12" />
          <stop offset="0.82" stopColor={NEON} stopOpacity="0.12" />
          <stop offset="1" stopColor={NEON} stopOpacity="0.45" />
        </linearGradient>
        <radialGradient id={`${u}pool`}>
          <stop offset="0" stopColor="#3fb6ff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#0a63d8" stopOpacity="0.9" />
        </radialGradient>
        <mask id={`${u}arc`} maskUnits="userSpaceOnUse" x="900" y="800" width="400" height="300">
          <path d={ANGLE_ARC} pathLength={1} fill="none" stroke="white" strokeWidth={30} style={drawn(arc)} />
        </mask>
      </defs>

      <g opacity={glass}>
        <path d={BODY} fill={`url(#${u}body)`} />
        <ellipse cx={CYL.cx} cy={CYL.bottom - 4} rx={CYL.rx - 22} ry={CYL.bottomRy - 14} fill={`url(#${u}pool)`} />
      </g>

      <g {...neon}>
        <path d={ellipse(CYL.top, CYL.topRy)} pathLength={1} style={drawn(rims)} />
        <path d={ellipse(CYL.bottom, CYL.bottomRy)} pathLength={1} style={drawn(rims)} />
        <path d={`M ${L} ${CYL.top} L ${L} ${CYL.bottom}`} pathLength={1} style={drawn(sides)} />
        <path d={`M ${R} ${CYL.top} L ${R} ${CYL.bottom}`} pathLength={1} style={drawn(sides)} />
        <path d="M 1000 140 L 1010 140 L 1010 1019" pathLength={1} style={drawn(marker)} />
        <path d="M 1010 1019 L 1272 1019" pathLength={1} style={drawn(foot)} />
        <path d="M 1010 857 L 1034 857" pathLength={1} style={drawn(notch)} />
        <path d={ANGLE_ARC} strokeDasharray="16 13" mask={`url(#${u}arc)`} />
      </g>

      <g
        opacity={Math.min(1, label * 1.5)}
        transform={`translate(1194 770) scale(${0.6 + 0.4 * label}) translate(-1194 -770)`}
      >
        <text
          x={1194}
          y={858}
          textAnchor="middle"
          fontFamily="Arial, Helvetica, sans-serif"
          fontWeight={700}
          fontSize={240}
          fill="#0b2a5e"
          stroke={NEON}
          strokeWidth={8}
          paintOrder="stroke"
          filter={`url(#${u}glow)`}
        >
          {count}
        </text>
      </g>
    </Stage>
  );
};

/* ── 6. Disc, then the droplets bead up ─────────────────────────────────── */

// Measured on raw-assets/2 Icons.png (copied to disc.png); disc-clean.png has
// them painted out. Each droplet is cut from disc.png with a soft elliptical mask.
const DROPLETS = [
  { cx: 271.5, cy: 96, rx: 17, ry: 17 },
  { cx: 233, cy: 140.5, rx: 20, ry: 23.5 },
  { cx: 197, cy: 196.5, rx: 25, ry: 26.5 },
  { cx: 149, cy: 277, rx: 31, ry: 35 },
];

const Droplet = ({ d, i, u, start }) => {
  const k = Math.max(0, usePop(start, { damping: 7, stiffness: 140 }));
  // Squash-and-stretch: wider than tall on the overshoot, like a bead settling.
  return (
    <g transform={`translate(${d.cx} ${d.cy}) scale(${k} ${k * (2 - k)}) translate(${-d.cx} ${-d.cy})`}>
      <mask id={`${u}d${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="447" height="401">
        <ellipse cx={d.cx - 1} cy={d.cy + 1} rx={d.rx + 5} ry={d.ry + 5} fill="white" filter={`url(#${u}soft)`} />
      </mask>
      <SvgImage href={staticFile('projects/icon-animations/disc.png')} width={447} height={401} mask={`url(#${u}d${i})`} />
    </g>
  );
};

export const DropletBeads = () => {
  const u = useUid();
  const disc = usePop(0, { damping: 14, stiffness: 120 });

  return (
    <Stage viewBox="0 0 447 401" shadow={false}>
      <defs>
        <filter id={`${u}soft`}>
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>
      <g
        opacity={Math.min(1, disc * 1.4)}
        transform={`translate(212 203) scale(${0.85 + 0.15 * disc}) translate(-212 -203)`}
      >
        <SvgImage href={staticFile('projects/icon-animations/disc-clean.png')} width={447} height={401} />
        {DROPLETS.map((d, i) => (
          <Droplet key={i} d={d} i={i} u={u} start={30 + i * 14} />
        ))}
      </g>
    </Stage>
  );
};

/* ── 7. Two vials, then the caps seal on ────────────────────────────────── */

// Each cap is cut from vials-duo.png along its bottom edge — an ellipse arc
// fitted to the source (centre, radii). `neck` is the glass lip it lands on.
const VIAL_W = 1254;
const VIALS = [
  { cap: { cx: 345, cy: 377, rx: 241, ry: 88 }, x0: 100, x1: 600, neck: { cx: 349, cy: 440, rx: 172 }, start: 0, drop: 26 },
  { cap: { cx: 912, cy: 452, rx: 232, ry: 56 }, x0: 670, x1: 1160, neck: { cx: 916, cy: 488, rx: 167 }, start: 6, drop: 52 },
];
const LIFT = 300;

/** Everything above the cap's bottom arc, within its vial's column. */
const capRegion = ({ cap: c, x0, x1 }) =>
  `M ${x0} 0 L ${x1} 0 L ${x1} ${c.cy} L ${c.cx + c.rx} ${c.cy} ` +
  `A ${c.rx} ${c.ry} 0 0 1 ${c.cx - c.rx} ${c.cy} L ${x0} ${c.cy} Z`;

export const VialsSealed = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const src = staticFile('projects/icon-animations/vials-duo.png');

  return (
    <Stage viewBox="80 60 1100 1120" shadow={false}>
      <defs>
        <mask id={`${u}bodies`} maskUnits="userSpaceOnUse" x="0" y="0" width={VIAL_W} height={VIAL_W}>
          <rect width={VIAL_W} height={VIAL_W} fill="white" />
          {VIALS.map((v, i) => <path key={i} d={capRegion(v)} fill="black" />)}
        </mask>
        {VIALS.map((v, i) => (
          <React.Fragment key={i}>
            <mask id={`${u}cap${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width={VIAL_W} height={VIAL_W}>
              <path d={capRegion(v)} fill="white" />
            </mask>
            <clipPath id={`${u}col${i}`}>
              <rect x={v.x0} y={0} width={v.x1 - v.x0} height={VIAL_W} />
            </clipPath>
          </React.Fragment>
        ))}
      </defs>

      {VIALS.map((v, i) => {
        const rise = progress(frame, v.start, 22, Easing.out(Easing.cubic));
        // Easing.bounce settles at 1 from below, so the cap bounces on the neck
        // instead of overshooting into the glass.
        const fall = progress(frame, v.drop, 24, Easing.bounce);
        const shown = progress(frame, v.drop, 5);
        return (
          <g key={i}>
            <g opacity={rise} transform={`translate(0 ${50 * (1 - rise)})`}>
              <g clipPath={`url(#${u}col${i})`}>
                <SvgImage href={src} width={VIAL_W} height={VIAL_W} mask={`url(#${u}bodies)`} />
              </g>
              {/* the open neck's glass lip — gone once the cap lands */}
              <ellipse
                cx={v.neck.cx} cy={v.neck.cy} rx={v.neck.rx} ry={16}
                fill="none" stroke="white" strokeOpacity={0.55} strokeWidth={6}
                opacity={1 - fall}
              />
            </g>
            <g opacity={shown} transform={`translate(0 ${-LIFT * (1 - fall)})`}>
              <SvgImage href={src} width={VIAL_W} height={VIAL_W} mask={`url(#${u}cap${i})`} />
            </g>
          </g>
        );
      })}
    </Stage>
  );
};

/* ── 8. Four vials rise like a bar chart ────────────────────────────────── */

// Column boundaries sit in the gaps between vials; FLOOR is just below their bases.
const FOUR = { w: 1331, h: 1182, floor: 1160 };
const FOUR_COLS = [[0, 323, 472], [323, 618, 378], [618, 929, 285], [929, 1331, 29]]; // x0, x1, top

export const FourVialsRise = () => {
  const u = useUid();
  const src = staticFile('projects/icon-animations/four-vials.png');

  return (
    <Stage viewBox="40 0 1250 1182" shadow={false}>
      <defs>
        {FOUR_COLS.map(([x0, x1], i) => (
          <clipPath key={i} id={`${u}c${i}`}>
            <rect x={x0} y={0} width={x1 - x0} height={FOUR.floor} />
          </clipPath>
        ))}
      </defs>
      {FOUR_COLS.map(([, , top], i) => (
        <Riser key={i} clip={`url(#${u}c${i})`} start={i * 9} height={FOUR.floor - top} src={src} />
      ))}
    </Stage>
  );
};

/** One vial column emerging from the floor line, settling with a little spring. */
const Riser = ({ clip, start, height, src }) => {
  const s = usePop(start, { damping: 13, stiffness: 120 });
  return (
    <g clipPath={clip}>
      <SvgImage href={src} width={FOUR.w} height={FOUR.h} transform={`translate(0 ${(height + 20) * (1 - s)})`} />
    </g>
  );
};

/* ── 9. Dispensers lower, then pour into the vials ──────────────────────── */

// dispensers-clean.png has the streams painted out (rims rebuilt underneath);
// dispensers-streams.png holds just the streams. NOZZLE splits dispensers from vials.
const DISP = { w: 1268, h: 1241, nozzle: 462, pourTop: 455, pourBottom: 630 };
const DISP_COLS = [[0, 470], [470, 815], [815, 1268]];

export const DispenserPour = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const clean = staticFile('projects/icon-animations/dispensers-clean.png');
  const streams = staticFile('projects/icon-animations/dispensers-streams.png');
  const img = (href) => <SvgImage href={href} width={DISP.w} height={DISP.h} />;

  return (
    <Stage viewBox="120 30 1030 1180" shadow={false}>
      <defs>
        {DISP_COLS.map(([x0, x1], i) => (
          <React.Fragment key={i}>
            <clipPath id={`${u}top${i}`}>
              <rect x={x0} y={0} width={x1 - x0} height={DISP.nozzle} />
            </clipPath>
            <clipPath id={`${u}bot${i}`}>
              <rect x={x0} y={DISP.nozzle} width={x1 - x0} height={DISP.h - DISP.nozzle} />
            </clipPath>
            {/* the stream grows down from the nozzle */}
            <clipPath id={`${u}pour${i}`}>
              <rect
                x={x0}
                y={DISP.pourTop}
                width={x1 - x0}
                height={(DISP.pourBottom - DISP.pourTop) * progress(frame, 44 + i * 12, 12, Easing.in(Easing.quad))}
              />
            </clipPath>
          </React.Fragment>
        ))}
      </defs>

      {DISP_COLS.map((_, i) => {
        const rise = progress(frame, i * 4, 22, Easing.out(Easing.cubic));
        const lower = progress(frame, 12 + i * 4, 24, Easing.out(Easing.back(1.2)));
        return (
          <g key={i}>
            <g clipPath={`url(#${u}bot${i})`} opacity={rise}>
              <g transform={`translate(0 ${60 * (1 - rise)})`}>{img(clean)}</g>
            </g>
            <g clipPath={`url(#${u}pour${i})`}>{img(streams)}</g>
            <g clipPath={`url(#${u}top${i})`} opacity={Math.min(1, lower * 1.5)}>
              <g transform={`translate(0 ${-140 * (1 - lower)})`}>{img(clean)}</g>
            </g>
          </g>
        );
      })}
    </Stage>
  );
};

/* ── 10. Horizontal vial, then the cap slides on ────────────────────────── */

// The cap is cut along its collar's curved left edge (an ellipse arc fitted to
// the source); above and below the collar the cut runs straight down at CAPH.cx.
const CAPH = { w: 2106, h: 747, cx: 1622, cy: 392, rx: 121, ry: 205 };
const CAPH_REGION =
  `M ${CAPH.w} 0 L ${CAPH.cx} 0 L ${CAPH.cx} ${CAPH.cy - CAPH.ry} ` +
  `A ${CAPH.rx} ${CAPH.ry} 0 0 0 ${CAPH.cx} ${CAPH.cy + CAPH.ry} ` +
  `L ${CAPH.cx} ${CAPH.h} L ${CAPH.w} ${CAPH.h} Z`;

export const VialCapSlide = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const src = staticFile('projects/icon-animations/vial-capped.png');
  const enter = progress(frame, 0, 24, Easing.out(Easing.cubic));
  const slide = progress(frame, 30, 26, Easing.bounce);
  const shown = progress(frame, 30, 6);
  const img = <SvgImage href={src} width={CAPH.w} height={CAPH.h} />;

  return (
    <Stage viewBox="110 60 1880 640" shadow={false}>
      <defs>
        <mask id={`${u}body`} maskUnits="userSpaceOnUse" x="0" y="0" width={CAPH.w} height={CAPH.h}>
          <rect width={CAPH.w} height={CAPH.h} fill="white" />
          <path d={CAPH_REGION} fill="black" />
        </mask>
        <mask id={`${u}cap`} maskUnits="userSpaceOnUse" x="0" y="0" width={CAPH.w} height={CAPH.h}>
          <path d={CAPH_REGION} fill="white" />
        </mask>
      </defs>
      <g opacity={enter} transform={`translate(${-160 * (1 - enter)} 0)`}>
        <g mask={`url(#${u}body)`}>{img}</g>
        {/* the open neck's glass lip — gone once the cap is on */}
        <ellipse
          cx={CAPH.cx - 14} cy={CAPH.cy} rx={22} ry={CAPH.ry - 12}
          fill="none" stroke="white" strokeOpacity={0.5} strokeWidth={6}
          opacity={1 - slide}
        />
      </g>
      <g opacity={shown} transform={`translate(${520 * (1 - slide)} 0)`}>
        <g mask={`url(#${u}cap)`}>{img}</g>
      </g>
    </Stage>
  );
};

/* ── 11. Neon shield draws on, droplet falls in ─────────────────────────── */

// shield-outline.png / shield-drop.png are the two halves of the source. The
// shield is revealed by a thick brush along its centreline, peak → tip, both sides.
const SHIELD = { w: 1266, h: 1243 };
const SHIELD_HALVES = [
  'M 633 151 C 540 235 420 300 225 312 L 216 420 C 220 700 380 930 633 1075',
  'M 633 151 C 726 235 846 300 1041 312 L 1050 420 C 1046 700 886 930 633 1075',
];
const DROP_C = { x: 629, y: 615 }; // droplet centre, for squash

export const ShieldDrop = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const u = useUid();
  const draw = progress(frame, 0, 34);
  const fall = progress(frame, 36, 14, Easing.in(Easing.quad));
  // squash on impact, then spring back to round
  const settle = spring({ frame: frame - 50, fps, config: { damping: 8, stiffness: 180 } });
  const squash = frame < 50 ? 0 : 0.18 * (1 - settle);
  const pulse = interpolate(frame, [70, 82, 100], [0, 1, 0], clamp);
  const img = (name) => (
    <SvgImage href={staticFile(`projects/icon-animations/${name}`)} width={SHIELD.w} height={SHIELD.h} />
  );

  return (
    <Stage viewBox="140 60 986 1100" shadow={false}>
      <defs>
        <mask id={`${u}draw`} maskUnits="userSpaceOnUse" x="0" y="0" width={SHIELD.w} height={SHIELD.h}>
          {SHIELD_HALVES.map((d, i) => (
            <path key={i} d={d} pathLength={1} fill="none" stroke="white" strokeWidth={170}
              strokeLinecap="round" strokeLinejoin="round" style={drawnRound(draw)} />
          ))}
        </mask>
      </defs>
      <g style={{ filter: `drop-shadow(0 0 ${30 * pulse}px rgba(80,240,255,${0.9 * pulse}))` }}>
        <g mask={`url(#${u}draw)`}>{img('shield-outline.png')}</g>
        <g
          opacity={fall > 0 ? 1 : 0}
          transform={
            `translate(0 ${-520 * (1 - fall)}) ` +
            `translate(${DROP_C.x} ${DROP_C.y + 290}) scale(${1 + squash} ${1 - squash}) translate(${-DROP_C.x} ${-DROP_C.y - 290})`
          }
        >
          {img('shield-drop.png')}
        </g>
      </g>
    </Stage>
  );
};

/* ── 12. Interlocking gears turn ────────────────────────────────────────── */

// Both gears have 8 teeth (45° pitch), so they mesh at equal speed in opposite
// directions. 90° over the clip = two teeth, so frame 120 lines up with frame 0.
const GEARS = { w: 1536, h: 1024 };
const GEAR_PARTS = [
  { file: 'gear-big.png', cx: 594, cy: 635, dir: 1, start: 0 },
  { file: 'gear-small.png', cx: 1051.5, cy: 319.5, dir: -1, start: 6 },
];

export const GearsTurn = () => {
  const frame = useCurrentFrame();
  const angle = (90 * frame) / ICON_DURATION;

  return (
    <Stage viewBox="250 30 1100 940">
      {GEAR_PARTS.map((g) => (
        <Gear key={g.file} g={g} angle={angle * g.dir} />
      ))}
    </Stage>
  );
};

const Gear = ({ g, angle }) => {
  const s = Math.max(0, usePop(g.start, { damping: 12, stiffness: 140 }));
  return (
    <g transform={`translate(${g.cx} ${g.cy}) rotate(${angle}) scale(${s}) translate(${-g.cx} ${-g.cy})`}>
      <SvgImage href={staticFile(`projects/icon-animations/${g.file}`)} width={GEARS.w} height={GEARS.h} />
    </g>
  );
};

/* ── 13. Connector: the green pin fills up ──────────────────────────────── */

// connector-empty.png has the green faded to clear glass; connector.png is the
// original. The original is revealed bottom → top inside the pin's column.
const CONN = { w: 1327, h: 1186, pinX0: 570, pinX1: 760, pinTop: 185, pinBottom: 822, tip: { x: 663, y: 214 } };

export const ConnectorCharge = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const enter = Math.max(0, usePop(0, { damping: 14, stiffness: 120 }));
  const fill = progress(frame, 24, 40, Easing.inOut(Easing.quad));
  const flash = interpolate(frame, [62, 70, 92], [0, 1, 0], clamp);
  const level = CONN.pinBottom - (CONN.pinBottom - CONN.pinTop) * fill;
  const img = (name) => (
    <SvgImage href={staticFile(`projects/icon-animations/${name}`)} width={CONN.w} height={CONN.h} />
  );

  return (
    <Stage viewBox="300 150 730 900" shadow={false}>
      <defs>
        <linearGradient id={`${u}edge`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="white" stopOpacity="1" />
        </linearGradient>
        <mask id={`${u}fill`} maskUnits="userSpaceOnUse" x="0" y="0" width={CONN.w} height={CONN.h}>
          {/* soft leading edge on the rising liquid */}
          <rect x={CONN.pinX0} y={level - 24} width={CONN.pinX1 - CONN.pinX0} height={24} fill={`url(#${u}edge)`} />
          <rect x={CONN.pinX0} y={level} width={CONN.pinX1 - CONN.pinX0} height={CONN.h} fill="white" />
        </mask>
        <radialGradient id={`${u}glow`}>
          <stop offset="0" stopColor="#b6ffb0" stopOpacity="0.95" />
          <stop offset="1" stopColor="#3dff4a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g opacity={Math.min(1, enter * 1.4)} transform={`translate(663 620) scale(${0.85 + 0.15 * enter}) translate(-663 -620)`}>
        {img('connector-empty.png')}
        <g mask={`url(#${u}fill)`} opacity={fill > 0 ? 1 : 0}>{img('connector.png')}</g>
        <ellipse cx={CONN.tip.x} cy={CONN.tip.y} rx={150 * flash + 1} ry={110 * flash + 1} fill={`url(#${u}glow)`} opacity={flash} />
      </g>
    </Stage>
  );
};

/* ── 14. Syringe: plunger presses, drops fall ───────────────────────────── */

// Drawn in the syringe's own level frame (measured after rotating the source
// 134.5° about its centroid), then rotated back. Needle points +x.
const SYR = { angle: 134.5, cx: 799.1, cy: 491.3, pull: 150 };
const SYR_BARREL = 'M 564 395.5 L 1018 395.5 Q 1070 395.5 1070 447 L 1070 516 Q 1070 567.5 1018 567.5 L 564 567.5';
const SYR_TICKS = [726, 810, 905];
const SYR_TIP = { x: 380, y: 950 }; // needle tip in screen space, just below the point
const SYR_DROPS = [54, 68, 82];

/** A teardrop that forms at the tip, hangs, then falls and fades. */
const SyringeDrop = ({ start }) => {
  const frame = useCurrentFrame();
  const grow = progress(frame, start, 6, Easing.out(Easing.quad));
  const fall = progress(frame, start + 8, 14, Easing.in(Easing.quad));
  if (grow === 0 || fall === 1) return null;
  return (
    <g transform={`translate(${SYR_TIP.x} ${SYR_TIP.y + 120 * fall}) scale(${1.7 * grow})`} opacity={1 - fall}>
      <path d="M 0 -18 C 10 -4 16 4 16 12 A 16 16 0 0 1 -16 12 C -16 4 -10 -4 0 -18 Z" fill="white" />
    </g>
  );
};

export const SyringePress = () => {
  const frame = useCurrentFrame();
  const barrel = progress(frame, 0, 24);
  const flange = progress(frame, 8, 12);
  const front = progress(frame, 14, 16);
  const plungerIn = progress(frame, 16, 16, Easing.out(Easing.cubic));
  const liquid = progress(frame, 26, 10);
  const press = progress(frame, 42, 40, Easing.inOut(Easing.cubic));
  const off = -SYR.pull * (1 - press); // plunger offset along the axis
  const stroke = { fill: 'none', stroke: 'white', strokeWidth: 36, strokeLinecap: 'round', strokeLinejoin: 'round' };

  return (
    <Stage viewBox="300 -20 1000 1100">
      <g transform={`rotate(${SYR.angle} ${SYR.cx} ${SYR.cy})`}>
        {/* liquid drains toward the needle as the plunger presses */}
        <rect
          x={600 + 450 * press} y={413} width={450 * (1 - press)} height={135}
          fill="white" opacity={0.3 * liquid}
        />
        <g {...stroke}>
          <path d={SYR_BARREL} pathLength={1} style={drawnRound(barrel)} />
          <path d="M 564 357 L 564 619" pathLength={1} style={drawnRound(flange)} />
          {SYR_TICKS.map((x, i) => (
            <path key={x} d={`M ${x} 567.5 L ${x} 503`} pathLength={1} style={drawnRound(progress(frame, 24 + i * 4, 8))} />
          ))}
          <rect x={1070} y={443.5} width={136} height={75.5} rx={18} pathLength={1} strokeWidth={35} style={drawnRound(front)} />
          <path d="M 1222 478.5 L 1404 478.5" strokeWidth={27} pathLength={1} style={drawnRound(front)} />
        </g>
        {/* plunger: slides in already pulled back, then presses home */}
        <g {...stroke} opacity={plungerIn} transform={`translate(${off - 120 * (1 - plungerIn)} 0)`}>
          <path d="M 352 422 L 352 588" />
          <path d={`M 366 518.5 L ${546 - off + 120 * (1 - plungerIn)} 518.5`} strokeWidth={41} strokeLinecap="butt" />
        </g>
      </g>
      {SYR_DROPS.map((s) => (
        <SyringeDrop key={s} start={s} />
      ))}
    </Stage>
  );
};

/* ── Shared: raster layers split from one source, and a brush reveal ────── */

/** A full-canvas layer image from public/projects/icon-animations/. */
const Layer = ({ name, w, h }) => (
  <SvgImage href={staticFile(`projects/icon-animations/${name}.png`)} width={w} height={h} />
);

/** Mask that reveals its content along `paths` as `p` goes 0 → 1. */
const BrushMask = ({ id, paths, width, p, w, h }) => (
  <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
    {paths.map((d, i) => (
      <path key={i} d={d} pathLength={1} fill="none" stroke="white" strokeWidth={width}
        strokeLinecap="round" strokeLinejoin="round" style={drawnRound(p)} />
    ))}
  </mask>
);

/** Scale `children` about (cx, cy). */
const ScaleAbout = ({ cx, cy, sx, sy = sx, children, ...rest }) => (
  <g transform={`translate(${cx} ${cy}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`} {...rest}>
    {children}
  </g>
);

/* ── 15. Glass cylinder squeezed by the arrows ──────────────────────────── */

const CYLS = { w: 1536, h: 1024, cx: 767, cy: 514 };

export const CylinderSqueeze = () => {
  const frame = useCurrentFrame();
  const body = Math.max(0, usePop(0, { damping: 14, stiffness: 120 }));
  const fly = progress(frame, 18, 18, Easing.out(Easing.cubic));
  // two presses: each a short in-and-out pulse
  const press = [48, 72].reduce((acc, s) => Math.max(acc, Math.sin(Math.PI * progress(frame, s, 14, (t) => t))), 0);
  const nudge = 300 * (1 - fly) - 16 * press;

  return (
    <Stage viewBox="200 40 1140 950" shadow={false}>
      <ScaleAbout cx={CYLS.cx} cy={CYLS.cy} sx={(0.85 + 0.15 * body) * (1 - 0.035 * press)} sy={0.85 + 0.15 * body}
        opacity={Math.min(1, body * 1.4)}>
        <Layer name="cyl-body" w={CYLS.w} h={CYLS.h} />
      </ScaleAbout>
      <g opacity={fly} transform={`translate(${-nudge} 0)`}>
        <Layer name="cyl-arrow-l" w={CYLS.w} h={CYLS.h} />
      </g>
      <g opacity={fly} transform={`translate(${nudge} 0)`}>
        <Layer name="cyl-arrow-r" w={CYLS.w} h={CYLS.h} />
      </g>
    </Stage>
  );
};

/* ── 16. Hand rises, the medical cross drops into it ────────────────────── */

const HANDC = { w: 1312, h: 1199, cross: { x: 740, y: 372 } };

export const HandCross = () => {
  const frame = useCurrentFrame();
  const hand = progress(frame, 0, 22, Easing.out(Easing.cubic));
  const drop = progress(frame, 22, 26, Easing.bounce);
  const pop = Math.max(0, usePop(22, { damping: 10, stiffness: 150 }));
  // one gentle float that ends exactly where it started
  const bob = -10 * Math.sin(2 * Math.PI * progress(frame, 60, 60, (t) => t));

  return (
    <Stage viewBox="100 90 1060 1050">
      <g opacity={hand} transform={`translate(0 ${120 * (1 - hand)})`}>
        <Layer name="hand" w={HANDC.w} h={HANDC.h} />
      </g>
      <g opacity={drop > 0 ? 1 : 0} transform={`translate(0 ${-320 * (1 - drop) + bob})`}>
        <ScaleAbout cx={HANDC.cross.x} cy={HANDC.cross.y} sx={0.6 + 0.4 * pop}>
          <Layer name="hand-cross" w={HANDC.w} h={HANDC.h} />
        </ScaleAbout>
      </g>
    </Stage>
  );
};

/* ── 17. Tooth vs syringe: both pop in, the slash draws between them ────── */

const TOOTHV = { w: 1584, h: 993 };
const TOOTH_SLASH = ['M 1048 40 L 524 908'];

export const ToothVsSyringe = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const tooth = Math.max(0, usePop(0));
  const syringe = Math.max(0, usePop(10));
  const slash = progress(frame, 32, 18, Easing.inOut(Easing.cubic));

  return (
    <Stage viewBox="60 20 1460 920" shadow={false}>
      <defs>
        <BrushMask id={`${u}slash`} paths={TOOTH_SLASH} width={130} p={slash} w={TOOTHV.w} h={TOOTHV.h} />
      </defs>
      <ScaleAbout cx={384} cy={408} sx={tooth}>
        <Layer name="tooth" w={TOOTHV.w} h={TOOTHV.h} />
      </ScaleAbout>
      <ScaleAbout cx={1136} cy={460} sx={syringe}>
        <Layer name="tooth-syringe" w={TOOTHV.w} h={TOOTHV.h} />
      </ScaleAbout>
      <g mask={`url(#${u}slash)`}>
        <Layer name="tooth-slash" w={TOOTHV.w} h={TOOTHV.h} />
      </g>
    </Stage>
  );
};

/* ── 18. Shield draws on, then the tick ─────────────────────────────────── */

const SHIELDC = { w: 1268, h: 1241 };
const SHIELDC_HALVES = [
  'M 634 145 C 560 230 420 290 240 318 L 220 420 C 222 700 380 960 634 1110',
  'M 634 145 C 708 230 848 290 1028 318 L 1050 420 C 1046 700 888 960 634 1110',
];
const SHIELDC_TICK = ['M 440 612 L 585 785 L 870 480'];

export const ShieldCheck = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const outline = progress(frame, 0, 34);
  const tick = progress(frame, 38, 18, Easing.inOut(Easing.quad));
  const settle = Math.max(0, usePop(56, { damping: 9, stiffness: 160 }));
  const thump = frame < 56 ? 1 : 1 + 0.05 * Math.sin(Math.PI * Math.min(1, settle));

  return (
    <Stage viewBox="160 80 950 1090">
      <defs>
        <BrushMask id={`${u}outline`} paths={SHIELDC_HALVES} width={170} p={outline} w={SHIELDC.w} h={SHIELDC.h} />
        <BrushMask id={`${u}tick`} paths={SHIELDC_TICK} width={130} p={tick} w={SHIELDC.w} h={SHIELDC.h} />
      </defs>
      <ScaleAbout cx={634} cy={620} sx={thump}>
        <g mask={`url(#${u}outline)`}>
          <Layer name="shieldcheck-outline" w={SHIELDC.w} h={SHIELDC.h} />
        </g>
        <g mask={`url(#${u}tick)`}>
          <Layer name="shieldcheck-tick" w={SHIELDC.w} h={SHIELDC.h} />
        </g>
      </ScaleAbout>
    </Stage>
  );
};

/** A column of a layer rising out of a floor line, settling with a little spring. */
const RiseFromFloor = ({ id, x0, x1, top, floor, start, children }) => {
  const s = usePop(start, { damping: 13, stiffness: 120 });
  return (
    <>
      <clipPath id={id}>
        <rect x={x0} y={-2000} width={x1 - x0} height={floor + 2000} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <g transform={`translate(0 ${(floor - top + 20) * (1 - s)})`}>{children}</g>
      </g>
    </>
  );
};

/* ── 19. Two vials rise, the gold caps drop on ──────────────────────────── */

// goldcaps-caps.png holds the caps, cut along their bottom arcs; goldcaps-vials.png the rest.
const GOLD = { w: 1254, h: 1254, floor: 1205 };
const GOLD_VIALS = [
  { x0: 0, x1: 650, top: 177, rise: 0, drop: 34 },
  { x0: 650, x1: 1254, top: 335, rise: 8, drop: 44 },
];

export const GoldCapsDrop = () => {
  const frame = useCurrentFrame();
  const u = useUid();

  return (
    <Stage viewBox="230 20 820 1220" shadow={false}>
      {GOLD_VIALS.map((v, i) => {
        // Easing.bounce settles at 1 from below, so the cap bounces on the neck.
        const fall = progress(frame, v.drop, 24, Easing.bounce);
        return (
          <g key={i}>
            <RiseFromFloor id={`${u}v${i}`} {...v} floor={GOLD.floor} start={v.rise}>
              <Layer name="goldcaps-vials" w={GOLD.w} h={GOLD.h} />
            </RiseFromFloor>
            <clipPath id={`${u}c${i}`}>
              <rect x={v.x0} y={-1000} width={v.x1 - v.x0} height={GOLD.h + 1000} />
            </clipPath>
            <g clipPath={`url(#${u}c${i})`} opacity={progress(frame, v.drop, 5)}>
              <g transform={`translate(0 ${-320 * (1 - fall)})`}>
                <Layer name="goldcaps-caps" w={GOLD.w} h={GOLD.h} />
              </g>
            </g>
          </g>
        );
      })}
    </Stage>
  );
};

/* ── 20. Tall vial, the cyan arrows press in on it ──────────────────────── */

// vial-arrows-clean.png has the glow behind the arrows rebuilt as plain glass.
const VSQ = { w: 887, h: 1774, cx: 443, cy: 940 };

export const VialSqueeze = () => {
  const frame = useCurrentFrame();
  const body = Math.max(0, usePop(0, { damping: 14, stiffness: 120 }));
  const fly = progress(frame, 18, 18, Easing.out(Easing.cubic));
  // two presses: each a short in-and-out pulse
  const press = [48, 72].reduce((acc, s) => Math.max(acc, Math.sin(Math.PI * progress(frame, s, 14, (t) => t))), 0);
  const nudge = 260 * (1 - fly) - 14 * press;
  const glow = { filter: `drop-shadow(0 0 ${18 * press}px rgba(60,230,255,${0.9 * press}))` };

  return (
    <Stage viewBox="-60 -20 1007 1814" shadow={false}>
      <ScaleAbout cx={VSQ.cx} cy={VSQ.cy} sx={(0.85 + 0.15 * body) * (1 - 0.03 * press)} sy={0.85 + 0.15 * body}
        opacity={Math.min(1, body * 1.4)}>
        <Layer name="vial-arrows-clean" w={VSQ.w} h={VSQ.h} />
      </ScaleAbout>
      <g opacity={fly} style={glow}>
        <g transform={`translate(${-nudge} 0)`}>
          <Layer name="vial-arrow-l" w={VSQ.w} h={VSQ.h} />
        </g>
        <g transform={`translate(${nudge} 0)`}>
          <Layer name="vial-arrow-r" w={VSQ.w} h={VSQ.h} />
        </g>
      </g>
    </Stage>
  );
};

/* ── 21. Vial rises, cap drops on, the riveted fitting slides down ──────── */

// bands-vial.png has the glass behind the fitting rebuilt; the fitting slides
// down the straight part of the vial, so it never leaves the glass.
const BANDS = { w: 1088, h: 1445, cx: 545, cy: 995, slide: 480 };

export const VialBandsFit = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const u = useUid();
  const cap = progress(frame, 22, 24, Easing.bounce);
  const slide = progress(frame, 50, 26, Easing.out(Easing.back(1.3)));
  // the fitting arrives a touch loose, then clamps onto the glass
  const grip = spring({ frame: frame - 74, fps, config: { damping: 9, stiffness: 170 } });
  const loose = frame < 74 ? 0.08 : 0.08 * (1 - grip);

  return (
    <Stage viewBox="180 -40 730 1510" shadow={false}>
      <RiseFromFloor id={`${u}v`} x0={0} x1={BANDS.w} top={172} floor={BANDS.h} start={0}>
        <Layer name="bands-vial" w={BANDS.w} h={BANDS.h} />
      </RiseFromFloor>
      <g opacity={progress(frame, 22, 5)} transform={`translate(0 ${-300 * (1 - cap)})`}>
        <Layer name="bands-cap" w={BANDS.w} h={BANDS.h} />
      </g>
      <g opacity={progress(frame, 50, 8)} transform={`translate(0 ${-BANDS.slide * (1 - slide)})`}>
        <ScaleAbout cx={BANDS.cx} cy={BANDS.cy} sx={1 + loose} sy={1}>
          <Layer name="bands-fitting" w={BANDS.w} h={BANDS.h} />
        </ScaleAbout>
      </g>
    </Stage>
  );
};

/* ── 22. Twin vials rise, then clink together twice ─────────────────────── */

// Each vial tips about the centre of its base. Their lips are 73px apart, so
// 1.6° (≈35px at the top) each just closes the gap.
const TWIN = { w: 1199, h: 1312, floor: 1290, tilt: 1.6, spark: { x: 600, y: 40 } };
const TWIN_VIALS = [
  { x0: 0, x1: 600, top: 29, start: 0, base: 475, dir: 1 },
  { x0: 600, x1: 1199, top: 29, start: 9, base: 723, dir: -1 },
];
const CLINKS = [50, 72];
// 4-point star, unit radius
const SPARK = 'M 0 -1 C 0.08 -0.2 0.2 -0.08 1 0 C 0.2 0.08 0.08 0.2 0 1 C -0.08 0.2 -0.2 0.08 -1 0 C -0.2 -0.08 -0.08 -0.2 0 -1 Z';

export const TwinVialsClink = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  // each clink: tip in, touch at the midpoint, settle back upright
  const tip = CLINKS.reduce((acc, s) => Math.max(acc, Math.sin(Math.PI * progress(frame, s, 14, (t) => t))), 0);
  const spark = CLINKS.reduce((acc, s) => Math.max(acc, interpolate(frame, [s + 5, s + 8, s + 20], [0, 1, 0], clamp)), 0);

  return (
    <Stage viewBox="230 -60 740 1370" shadow={false}>
      {TWIN_VIALS.map((v, i) => (
        <RiseFromFloor key={i} id={`${u}c${i}`} {...v} floor={TWIN.floor}>
          <g transform={`rotate(${v.dir * TWIN.tilt * tip} ${v.base} ${TWIN.floor})`}>
            <Layer name="twin-vials" w={TWIN.w} h={TWIN.h} />
          </g>
        </RiseFromFloor>
      ))}
      <g
        transform={`translate(${TWIN.spark.x} ${TWIN.spark.y}) rotate(${45 * spark}) scale(${70 * spark})`}
        opacity={spark}
        style={{ filter: 'drop-shadow(0 0 8px rgba(190,235,255,0.9))' }}
      >
        <path d={SPARK} fill="white" />
      </g>
    </Stage>
  );
};

/* ── 23. Dispensers lower over two vials, teal streams pour ─────────────── */

// teal-clean.png has the streams lifted out (glass inside the necks rebuilt);
// teal-streams.png holds just the streams. NOZZLE splits dispensers from vials.
const TEAL = { w: 948, h: 1659, nozzle: 640, pourTop: 584, pourBottom: 740 };
const TEAL_COLS = [[0, 474], [474, 948]];

export const TealPour = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const img = (name) => <Layer name={name} w={TEAL.w} h={TEAL.h} />;

  return (
    <Stage viewBox="60 60 830 1520" shadow={false}>
      <defs>
        {TEAL_COLS.map(([x0, x1], i) => (
          <React.Fragment key={i}>
            <clipPath id={`${u}top${i}`}>
              <rect x={x0} y={0} width={x1 - x0} height={TEAL.nozzle} />
            </clipPath>
            <clipPath id={`${u}bot${i}`}>
              <rect x={x0} y={TEAL.nozzle} width={x1 - x0} height={TEAL.h - TEAL.nozzle} />
            </clipPath>
            {/* the stream grows down from the nozzle */}
            <clipPath id={`${u}pour${i}`}>
              <rect
                x={x0}
                y={TEAL.pourTop}
                width={x1 - x0}
                height={(TEAL.pourBottom - TEAL.pourTop) * progress(frame, 46 + i * 12, 14, Easing.in(Easing.quad))}
              />
            </clipPath>
          </React.Fragment>
        ))}
      </defs>

      {TEAL_COLS.map((_, i) => {
        const rise = progress(frame, i * 5, 22, Easing.out(Easing.cubic));
        const lower = progress(frame, 14 + i * 5, 24, Easing.out(Easing.back(1.2)));
        return (
          <g key={i}>
            {/* clips inside the transforms: each cut travels with its piece */}
            <g transform={`translate(0 ${70 * (1 - rise)})`} opacity={rise}>
              <g clipPath={`url(#${u}bot${i})`}>{img('teal-clean')}</g>
            </g>
            <g clipPath={`url(#${u}pour${i})`}>{img('teal-streams')}</g>
            <g transform={`translate(0 ${-160 * (1 - lower)})`} opacity={Math.min(1, lower * 1.5)}>
              <g clipPath={`url(#${u}top${i})`}>{img('teal-clean')}</g>
            </g>
          </g>
        );
      })}
    </Stage>
  );
};

/* ── 24. Neon chip: circuit lines grow out of the chip, flames on top ───── */

// The art is split: chip-core.png is the chip alone (body, spires, reflection),
// cut from the source; every trace, ribbon and node is redrawn here as vector
// neon in the source's pixel space. Each line runs its own cycle — a bright
// neon stroke grows out of the chip, holds, then its tail leaves the chip and
// runs off the end — over a dim always-on copy, staggered so the circuit is
// never empty. All motion is periodic in t = frame / ICON_DURATION, so frame
// 120 = frame 0 and the clip loops seamlessly.
const CHIP = { w: 1875, h: 839, baseY: 472 };
const CHIP_NEON = { B: ['#38b6ff', '#8fe3ff'], G: ['#22e04a', '#a8ff9e'], C: ['#22d8ff', '#a6f4ff'] };

// [points from the chip outward, colour, width, phase]
const CHIP_LINES = [
  ['604 540 520 528 420 512 385 509 163 512 28 516', 'B', 4, 0.0],
  ['604 584 440 585 370 584 330 570 283 554 80 559 35 560', 'B', 4, 0.42],
  ['604 597 310 602 260 625 60 647', 'B', 4, 0.18],
  ['604 600 430 610 370 625 320 652 265 660 65 692', 'G', 5, 0.62],
  ['604 610 450 625 420 635 380 675 360 682 105 732', 'G', 5, 0.3],
  ['606 640 520 650 475 700 460 705 250 752 90 790', 'G', 6, 0.8],
  ['650 650 570 670 520 737 470 752 400 767', 'C', 5, 0.08],
  ['604 530 490 500 470 487 350 485', 'G', 4, 0.55],
  ['1262 545 1400 530 1500 520 1600 512 1672 512 1835 512', 'B', 4, 0.12],
  ['1262 590 1400 588 1480 589 1500 584 1580 557 1757 557 1835 557', 'B', 4, 0.5],
  ['1262 600 1380 610 1530 607 1585 632 1780 647', 'B', 4, 0.72],
  ['1262 620 1405 625 1470 625 1525 662 1585 670 1795 700', 'C', 5, 0.25],
  ['1262 625 1380 625 1470 685 1745 745', 'B', 4, 0.9],
  ['1262 640 1330 645 1395 705 1460 725 1620 765', 'C', 5, 0.38],
  ['1262 650 1305 670 1360 745', 'B', 4, 0.66],
  ['1262 660 1295 735', 'B', 3, 0.02],
  ['1262 525 1330 505 1360 475 1480 470 1504 470 1602 471', 'B', 4, 0.85],
  ['1640 487 1757 487 1810 487', 'B', 3, 0.6],
].map(([pts, c, w, phase]) => ({ pts: pairs(pts), c, w, phase }));

// Ribbons: bundles of smooth strands fanning out from the chip.
const CHIP_RIBBONS = [
  { c: 'B', phase: 0.33, pts: '604 525 475 490 350 470 250 452 150 428 30 402',
    strands: [[-24, 5], [-9, 9], [5, 4], [17, 7], [28, 3]] },
  { c: 'G', phase: 0.75, pts: '1262 560 1380 535 1480 505 1580 480 1680 458 1780 415 1865 330',
    strands: [[-30, 4], [-12, 9], [4, 6], [20, 8], [34, 4]] },
].map((r) => ({ ...r, pts: pairs(r.pts) }));

// [x, y, colour] — the glowing junctions, measured off the source.
const CHIP_NODES = [
  [163, 512, 'B'], [80, 559, 'B'], [283, 554, 'G'], [444, 612, 'G'], [265, 660, 'G'],
  [260, 751, 'G'], [470, 752, 'C'], [470, 487, 'G'], [259, 455, 'B'], [406, 468, 'B'],
  [1672, 512, 'B'], [1580, 557, 'G'], [1757, 557, 'B'], [1400, 588, 'B'], [1587, 670, 'C'],
  [1463, 725, 'C'], [1504, 470, 'G'], [1602, 471, 'B'], [1757, 487, 'B'], [1692, 452, 'G'],
];
const CHIP_SPIRES = [
  [630, 420], [650, 390], [698, 360], [755, 325], [812, 305], [867, 278], [938, 175],
  [1000, 290], [1057, 300], [1112, 332], [1170, 355], [1210, 400], [1230, 420],
];

function pairs(s) {
  const n = s.split(' ').map(Number);
  const out = [];
  for (let i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]]);
  return out;
}
const polyD = (p) => `M ${p.map((q) => q.join(' ')).join(' L ')}`;
/** Smooth curve through the points (Catmull-Rom as cubic Béziers). */
const smoothD = (p) => {
  let d = `M ${p[0].join(' ')}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    d += ` C ${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
  }
  return d;
};
/** Point at fraction f of a polyline's length, and where along it (x, y) sits. */
const polyAt = (p, f) => {
  const segs = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  let left = f * segs.reduce((a, b) => a + b, 0);
  for (let i = 0; i < segs.length; i++) {
    if (left <= segs[i] || i === segs.length - 1) {
      const k = Math.min(1, left / segs[i]);
      return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k];
    }
    left -= segs[i];
  }
};
const TAU = Math.PI * 2;
const frac = (x) => x - Math.floor(x);
const smooth01 = (x) => x * x * (3 - 2 * x);
/** The lit window [tail, head] of a line at cycle position c (0..1). */
const litWindow = (c) => ({
  head: smooth01(Math.min(1, c / 0.4)),
  tail: smooth01(Math.max(0, (c - 0.62) / 0.38)),
});

// Where each node sits along its nearest line (or ribbon spine), so it lights
// when the neon reaches it.
const CHIP_NODE_HOOKS = CHIP_NODES.map(([x, y]) => {
  let best = { dist: Infinity };
  [...CHIP_LINES, ...CHIP_RIBBONS].forEach((ln) => {
    for (let s = 0; s <= 200; s++) {
      const [px, py] = polyAt(ln.pts, s / 200);
      const dist = Math.hypot(px - x, py - y);
      if (dist < best.dist) best = { dist, ln, f: s / 200 };
    }
  });
  return best;
});

export const NeonChip = () => {
  const frame = useCurrentFrame();
  const u = useUid();
  const t = frame / ICON_DURATION;
  const sin = (cycles, phase = 0) => Math.sin(TAU * (cycles * t + phase));
  const region = { filterUnits: 'userSpaceOnUse', x: -200, y: -200, width: CHIP.w + 400, height: CHIP.h + 400 };
  const cycle = (ln) => frac(t + ln.phase);
  const lit = (ln) => {
    const { head, tail } = litWindow(cycle(ln));
    return { strokeDasharray: `${Math.max(0, head - tail)} 2`, strokeDashoffset: -tail };
  };
  const common = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round', pathLength: 1 };

  // One neon stroke: dim base, blurred glow, coloured body, white-hot core.
  const neon = (key, d, ln, w) => {
    const [col, hi] = CHIP_NEON[ln.c];
    const win = lit(ln);
    return {
      base: <path key={key} d={d} {...common} stroke={col} strokeWidth={w} opacity={0.3} />,
      glow: <path key={key} d={d} {...common} {...win} stroke={col} strokeWidth={w * 5} />,
      body: (
        <g key={key}>
          <path d={d} {...common} {...win} stroke={hi} strokeWidth={w * 1.3} />
          <path d={d} {...common} {...win} stroke="white" strokeWidth={w * 0.45} />
        </g>
      ),
    };
  };
  const strokes = [
    ...CHIP_LINES.map((ln, i) => neon(`l${i}`, polyD(ln.pts), ln, ln.w * 1.8)),
    ...CHIP_RIBBONS.flatMap((rb, r) =>
      rb.strands.map(([off, w], s) => {
        // strands start bundled at the chip and fan out toward the far end
        const pts = rb.pts.map(([x, y], i) => [x, y + off * (0.25 + 0.75 * (i / (rb.pts.length - 1)))]);
        return neon(`r${r}-${s}`, smoothD(pts), { ...rb, phase: rb.phase + s * 0.03 }, w * 1.5);
      }),
    ),
  ];

  return (
    <Stage viewBox={`0 0 ${CHIP.w} ${CHIP.h}`} shadow={false}>
      <defs>
        <filter id={`${u}glow`} {...region}><feGaussianBlur stdDeviation="12" /></filter>
        <filter id={`${u}flame`} {...region}><feGaussianBlur stdDeviation="3" /></filter>
        <linearGradient id={`${u}fire`} x1="0" x2="0" y1="1" y2="0">
          {/* transparent at the root so the tongue rises out of the chip, not onto it */}
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.18" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="0.4" stopColor="#7fe6ff" stopOpacity="0.7" />
          <stop offset="0.75" stopColor="#2a9dff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#1a6dff" stopOpacity="0" />
        </linearGradient>
        {Object.entries(CHIP_NEON).map(([k, [col, hi]]) => (
          <radialGradient key={k} id={`${u}dot${k}`}>
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.3" stopColor={hi} stopOpacity="0.9" />
            <stop offset="1" stopColor={col} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>

      {/* circuit, behind the chip so every line emerges from under it */}
      <g>{strokes.map((s) => s.base)}</g>
      <g filter={`url(#${u}glow)`} opacity={0.95} style={{ mixBlendMode: 'screen' }}>{strokes.map((s) => s.glow)}</g>
      <g>{strokes.map((s) => s.body)}</g>

      {/* draw heads: a bright spark riding the front of each growing line */}
      <g style={{ mixBlendMode: 'screen' }}>
        {CHIP_LINES.map((ln, i) => {
          const c = cycle(ln);
          if (c >= 0.4) return null;
          const [x, y] = polyAt(ln.pts, litWindow(c).head);
          return <circle key={i} cx={x} cy={y} r={24} fill={`url(#${u}dot${ln.c})`} opacity={Math.sin(Math.PI * (c / 0.4))} />;
        })}
        {/* nodes light when the neon reaches them, dim when its tail passes */}
        {CHIP_NODES.map(([x, y, c], i) => {
          const { ln, f } = CHIP_NODE_HOOKS[i];
          const { head, tail } = litWindow(cycle(ln));
          const on = Math.min(1, Math.max(0, (head - f) * 12)) * Math.min(1, Math.max(0, (f - tail) * 12));
          const flare = 1 + 0.15 * sin(4, i * 0.21);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={9} fill="white" opacity={0.35 + 0.65 * on} />
              <circle cx={x} cy={y} r={(22 + 22 * on) * flare} fill={`url(#${u}dot${c})`} opacity={0.3 + 0.7 * on} />
            </g>
          );
        })}
      </g>

      <SvgImage href={staticFile('projects/icon-animations/chip-core.png')} width={CHIP.w} height={CHIP.h} />

      {/* flames: one flickering tongue per spire, rooted on the chip's top */}
      <g style={{ mixBlendMode: 'screen' }} filter={`url(#${u}flame)`}>
        {CHIP_SPIRES.map(([x, tip], i) => {
          const ph = i * 0.173;
          const flick = 0.5 * sin(3, ph) + 0.3 * sin(5, ph * 2) + 0.2 * sin(8, ph * 3);
          const h = (CHIP.baseY - tip) * (0.95 + 0.2 * flick);
          const w = i === 6 ? 26 : 14;
          const tx = x + 7 * sin(2, ph + 0.3) + 3 * sin(7, ph);
          const ty = CHIP.baseY - h;
          const tongue = (k) =>
            `M ${x - w * k} ${CHIP.baseY} Q ${x - w * k * 0.5} ${CHIP.baseY - h * 0.55} ${tx} ${ty} ` +
            `Q ${x + w * k * 0.5} ${CHIP.baseY - h * 0.55} ${x + w * k} ${CHIP.baseY} Z`;
          return (
            <g key={i} opacity={0.55 + 0.25 * flick}>
              <path d={tongue(1)} fill={`url(#${u}fire)`} />
              <path d={tongue(0.35)} fill={`url(#${u}fire)`} />
            </g>
          );
        })}
      </g>

      {/* embers drifting up off the flame tips, and the die centre breathing */}
      <g style={{ mixBlendMode: 'screen' }}>
        {CHIP_SPIRES.flatMap(([x, tip], i) =>
          [0, 0.5].map((off) => {
            const p = frac((i % 2 ? 2 : 1) * t + i * 0.29 + off);
            const cx = x + 10 * Math.sin(TAU * (p * 1.5 + i * 0.4));
            return <circle key={`${i}-${off}`} cx={cx} cy={tip + 30 - 140 * p} r={5 * (1 - p) + 2}
              fill={`url(#${u}dotC)`} opacity={Math.sin(Math.PI * p)} />;
          }),
        )}
        <circle cx={937} cy={518} r={55 + 15 * sin(2)} fill={`url(#${u}dotC)`} opacity={0.4 + 0.25 * sin(2)} />
      </g>
    </Stage>
  );
};

/* ── 25. Neon scissors cut the ribbon (inauguration) ───────────────────── */

// Split from the source PNG: scissors-ribbon.png (ribbon, middle rebuilt where
// the scissors hid it), scissors-a.png (top-left blade + right ring, on top)
// and scissors-b.png (top-right blade + left ring). Both halves turn about the
// pivot screw. Story: ribbon idles → scissors swoop in, open → snip → the two
// halves fall away and dangle, flash + confetti → scissors lift and leave →
// the ribbon swings back up and heals. Last frame = first, so it loops.
export const SNIP_DURATION = 150; // 5s @ 30fps
const SNIP = { w: 1774, h: 887, px: 877, py: 470, cutX: 878, bandY: 460, cut: 48 };
const CONFETTI_COLORS = ['#5fe3ff', '#ffffff', '#3d8bff', '#8dffb0', '#ffd76a', '#ff7ad9'];
const CONFETTI = Array.from({ length: 56 }, (_, i) => {
  const r = (k) => random(`snip-${i}-${k}`);
  const dir = (-90 + (r('a') - 0.5) * 150) * (Math.PI / 180);
  const speed = 700 + 700 * r('s');
  return {
    vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, spin: (r('w') - 0.5) * 1400,
    w: 26 + 16 * r('x'), h: 44 + 26 * r('y'), color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    delay: r('d') * 4, life: 1.3 + 0.7 * r('l'),
  };
});
const TWINKLES = Array.from({ length: 10 }, (_, i) => ({
  x: 200 + 1400 * random(`tw-x-${i}`), y: 110 + 300 * random(`tw-y-${i}`),
  start: SNIP.cut + 4 + Math.floor(40 * random(`tw-t-${i}`)), size: 50 + 45 * random(`tw-s-${i}`),
}));
const star = (x, y, s) =>
  `M ${x} ${y - s} Q ${x} ${y} ${x + s} ${y} Q ${x} ${y} ${x} ${y + s} Q ${x} ${y} ${x - s} ${y} Q ${x} ${y} ${x} ${y - s} Z`;

export const ScissorsSnip = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const u = useUid();
  const img = (name) => (
    <SvgImage href={staticFile(`projects/icon-animations/${name}.png`)} width={SNIP.w} height={SNIP.h} />
  );
  const sp = (start, config) => spring({ frame: frame - start, fps, config });

  // ── scissors: swoop in from the top right, open, snip, lift, fly off ──
  const enter = sp(6, { damping: 14, stiffness: 90 });
  const exit = progress(frame, 100, 22, Easing.in(Easing.cubic));
  const lift = sp(SNIP.cut + 4, { damping: 10, stiffness: 110 }) * (1 - exit);
  const sx = 520 * (1 - enter) + 380 * exit;
  const sy = -460 * (1 - enter) - 60 * lift - 520 * exit;
  const sRot = 28 * (1 - enter) - 6 * lift + 20 * exit;
  const sScale = (0.55 + 0.45 * enter) * (1 + 0.06 * lift) * (1 - 0.3 * exit);
  const sOpacity = Math.min(1, enter * 1.5) * (1 - exit);
  // blade angle (A's; B mirrors it): negative = wider open, positive = closing
  const blade =
    frame < 40 ? -18 * progress(frame, 10, 26)
      : frame < SNIP.cut ? -18 + 48 * progress(frame, 40, 8, Easing.in(Easing.cubic))
        : 30 - 30 * progress(frame, SNIP.cut + 6, 14, Easing.out(Easing.back(1.8)));

  // ── ribbon: halves fall away on the cut, dangle, then swing back up ──
  const fall = frame < SNIP.cut ? 0 : sp(SNIP.cut, { damping: 5, stiffness: 70, mass: 0.9 });
  const rejoin = progress(frame, 112, 26, Easing.inOut(Easing.cubic));
  const drop = fall * (1 - rejoin);
  const healFlash = interpolate(frame, [130, 138, 148], [0, 1, 0], clamp);

  // ── celebration ──
  const flash = interpolate(frame, [SNIP.cut - 1, SNIP.cut + 2, SNIP.cut + 20], [0, 1, 0], clamp);
  const wave = progress(frame, SNIP.cut, 26, Easing.out(Easing.cubic));
  const tSec = (frame - SNIP.cut) / fps;
  const shimmer = frame < 40 ? progress(frame, 0, 40) : 0; // light sweep across the ribbon before the cut

  const halfRibbon = (side) => {
    const s = side === 'L' ? -1 : 1;
    const ax = side === 'L' ? 330 : 1430; // each half hangs from its outer fold
    return (
      <g transform={`translate(${s * 30 * drop} ${10 * drop}) rotate(${-s * 24 * drop} ${ax} ${SNIP.bandY})`}>
        <g clipPath={`url(#${u}${side})`}>{img('scissors-ribbon')}</g>
        <rect x={SNIP.cutX - 4} y={318} width={8} height={285} fill="white"
          opacity={Math.min(1, drop * 2) * 0.9} filter={`url(#${u}soft)`} />
      </g>
    );
  };
  const scissors = (
    <>
      <g transform={`rotate(${-blade} ${SNIP.px} ${SNIP.py})`}>{img('scissors-b')}</g>
      <g transform={`rotate(${blade} ${SNIP.px} ${SNIP.py})`}>{img('scissors-a')}</g>
    </>
  );
  const region = { filterUnits: 'userSpaceOnUse', x: -400, y: -600, width: SNIP.w + 800, height: SNIP.h + 1000 };

  return (
    <Stage viewBox="40 70 1694 790" shadow={false}>
      <defs>
        <clipPath id={`${u}L`}><rect x="-200" y="-200" width={SNIP.cutX + 201} height={SNIP.h + 400} /></clipPath>
        <clipPath id={`${u}R`}><rect x={SNIP.cutX} y="-200" width={SNIP.w} height={SNIP.h + 400} /></clipPath>
        <filter id={`${u}soft`} {...region}><feGaussianBlur stdDeviation="6" /></filter>
        <filter id={`${u}glow`} {...region}><feGaussianBlur stdDeviation="18" /></filter>
        <radialGradient id={`${u}flash`}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#9be9ff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#1fa8ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${u}sweep`} x1="0" x2="1">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.5" stopColor="white" stopOpacity="0.55" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={`${u}ribbonMask`} maskUnits="userSpaceOnUse" x="0" y="0" width={SNIP.w} height={SNIP.h}>
          {img('scissors-ribbon')}
        </mask>
      </defs>

      {/* ribbon, with its halo swelling after the cut */}
      <g filter={`url(#${u}glow)`} style={{ mixBlendMode: 'screen' }} opacity={0.3 + 0.5 * flash}>
        {halfRibbon('L')}
        {halfRibbon('R')}
      </g>
      {halfRibbon('L')}
      {halfRibbon('R')}
      <rect x={-300 + 2400 * shimmer} y={280} width={300} height={360} fill={`url(#${u}sweep)`}
        mask={`url(#${u}ribbonMask)`} opacity={shimmer > 0 && shimmer < 1 ? 1 : 0} style={{ mixBlendMode: 'screen' }} />

      {/* scissors, with a breathing neon halo */}
      <g opacity={sOpacity}
        transform={`translate(${sx} ${sy}) rotate(${sRot} ${SNIP.px} ${SNIP.py}) translate(${SNIP.px} ${SNIP.py}) scale(${sScale}) translate(${-SNIP.px} ${-SNIP.py})`}>
        <g filter={`url(#${u}glow)`} style={{ mixBlendMode: 'screen' }} opacity={0.35 + 0.6 * flash}>{scissors}</g>
        {scissors}
      </g>

      {/* the cut: flash, shockwave rings, sparkle stars, confetti */}
      <g style={{ mixBlendMode: 'screen' }}>
        <ellipse cx={SNIP.cutX} cy={SNIP.bandY} rx={60 + 240 * flash} ry={50 + 180 * flash}
          fill={`url(#${u}flash)`} opacity={flash} />
        {[0, 0.25].map((lag, i) => {
          const w = Math.max(0, Math.min(1, (wave - lag) / (1 - lag)));
          return <ellipse key={i} cx={SNIP.cutX} cy={SNIP.bandY} rx={40 + 760 * w} ry={30 + 380 * w} fill="none"
            stroke="#8fe8ff" strokeWidth={30 * (1 - w) + 4} opacity={w > 0 && w < 1 ? (1 - w) * 0.9 : 0} filter={`url(#${u}soft)`} />;
        })}
        {TWINKLES.map((tw, i) => {
          const p = progress(frame, tw.start, 18, Easing.linear);
          const s = tw.size * Math.sin(Math.PI * p);
          return p > 0 && p < 1 ? <path key={i} d={star(tw.x, tw.y, s)} fill="white" /> : null;
        })}
        {healFlash > 0 && (
          <rect x={SNIP.cutX - 28} y={310} width={56} height={300} fill={`url(#${u}flash)`} opacity={healFlash} />
        )}
      </g>
      {CONFETTI.map((c, i) => {
        const t = tSec - c.delay / fps;
        if (t <= 0 || t > c.life) return null;
        const x = SNIP.cutX + c.vx * t;
        const y = SNIP.bandY + c.vy * t + 0.5 * 1500 * t * t;
        const fade = Math.min(1, (c.life - t) / 0.4);
        return (
          <rect key={i} x={-c.w / 2} y={-c.h / 2} width={c.w} height={c.h} rx={3} fill={c.color} opacity={fade}
            transform={`translate(${x} ${y}) rotate(${c.spin * t}) scale(1 ${Math.cos(t * 9 + i)})`}
            style={{ filter: `drop-shadow(0 0 14px ${c.color})` }} />
        );
      })}
    </Stage>
  );
};
