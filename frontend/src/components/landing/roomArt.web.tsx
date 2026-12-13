/**
 * The room's paintings (web only). Everything is drawn the way the landing page's kitten was:
 * gouache shapes (wobbled edges, a dry-brush grain), coloured-pencil lines and loose washes,
 * all SVG filters. The room is laid out on a 1600 × 900 board; each thing that moves or answers
 * a hand (the kitten, her toys, the mug, the box's front, Mocha's note) is its own small SVG whose
 * viewBox is its rectangle on that board, so it can be painted in board coordinates and placed
 * as a layer of its own. The kitten keeps her own coordinates (the original drawing's) and is a
 * puppet: tail, body, head (eyes, pupils, shut eyes), jointed forelegs.
 */

/** The board, and where each layer sits on it. */
export const BOARD = { w: 1600, h: 900 };

/** The kitten drawing's own coordinates, and its scale on the board. */
export const KITTEN = { vb: { x: 40, y: 88, w: 656, h: 376 }, s: 0.9255, left: 621.45, top: 429 };
const kx = (x: number) => KITTEN.left + (x - KITTEN.vb.x) * KITTEN.s;
const ky = (y: number) => KITTEN.top + (y - KITTEN.vb.y) * KITTEN.s;

type Rect = { x: number; y: number; w: number; h: number };
/** Where each layer rests: the wide room, and the phone's closer view. */
export const HOME: Record<'wide' | 'narrow', Record<string, Rect>> = {
  wide: {
    kitten: { x: KITTEN.left, y: KITTEN.top, w: KITTEN.vb.w * KITTEN.s, h: KITTEN.vb.h * KITTEN.s },
    mouse: { x: kx(560), y: ky(400), w: 136 * KITTEN.s, h: 58 * KITTEN.s },
    yarn: { x: 406, y: 700, w: 92, h: 84 },
    wand: { x: 190, y: 760, w: 450, h: 100 },
    mug: { x: 1100, y: 400, w: 70, h: 50 },
    box: { x: 150, y: 600, w: 230, h: 150 },
    note: { x: 1318, y: 318, w: 180, h: 196 },
    window: { x: 846, y: 136, w: 288, h: 314 },
  },
  narrow: {
    kitten: { x: KITTEN.left, y: KITTEN.top, w: KITTEN.vb.w * KITTEN.s, h: KITTEN.vb.h * KITTEN.s },
    mouse: { x: kx(560), y: ky(400), w: 136 * KITTEN.s, h: 58 * KITTEN.s },
    yarn: { x: 610, y: 716, w: 92, h: 84 },
    mug: { x: 1100, y: 400, w: 70, h: 50 },
    window: { x: 846, y: 136, w: 288, h: 314 },
  },
};

/** What the camera frames: all of the room when wide, the window and the kitten on a phone. */
export const VIEW = { narrow: { x: 600, y: 130, w: 680, h: 680 } };

/** The floor her toys can be moved over, and the sill the mug sits on. */
export const FLOOR = { wide: { x0: 40, x1: 1240, y0: 690, y1: 862 }, narrow: { x0: 604, x1: 1276, y0: 690, y1: 808 } };
export const SILL = { x0: 820, x1: 1164, edge: 1150, floorY: 776 };

const C = {
  paper: '#FFF9F0',
  butter: '#FFF0D5',
  sun: '#FFE6B8',
  floor: '#F5E6CF',
  ink: '#382219',
  cocoa: '#553628',
  cocoaSoft: '#8A6450',
  terracotta: '#D97745',
  terracottaDeep: '#B45E35',
  olive: '#838754',
  oliveDeep: '#666A3F',
  oliveLight: '#A9AC78',
  sky: '#EEF0DC',
  rose: '#E3A898',
  roseDeep: '#C27C6A',
  kraft: '#D8A764',
  kraftDeep: '#B7853F',
  kraftInside: '#7C5530',
  fridge: '#FCF5EA',
  fridgeShade: '#EFE2CF',
  magnet: '#C47A3D',
  white: '#FFFFFF',
  // The kitten
  fur: '#2A1C17',
  furFar: '#1C130F',
  furLight: '#56423A',
  furHighlight: '#7A665C',
  eye: '#C8B65A',
  pupil: '#170F0C',
  rosePad: '#C98676',
};

/** The filters, defined once in the backdrop and shared by every layer on the page. */
function Filters() {
  return (
    <defs>
      {/* Room scale: bounding-box regions, so any object can use them. */}
      <filter id="rm-gouache" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="21" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="5" xChannelSelector="R" yChannelSelector="G" result="shape" />
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="fine" />
        <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.9 0 0 0 -0.95" result="speck" />
        <feComposite in="speck" in2="shape" operator="in" result="specks" />
        <feComponentTransfer in="specks" result="softSpecks"><feFuncA type="linear" slope="0.2" /></feComponentTransfer>
        <feMerge><feMergeNode in="shape" /><feMergeNode in="softSpecks" /></feMerge>
      </filter>
      <filter id="rm-pencil" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="9" result="tooth" />
        <feDisplacementMap in="SourceGraphic" in2="tooth" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="line" />
        <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.4 -0.7" result="paper" />
        <feComposite in="line" in2="paper" operator="in" />
      </filter>
      <filter id="rm-drybrush" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.12" numOctaves="2" seed="13" result="bristle" />
        <feColorMatrix in="bristle" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -1.05" result="mask" />
        <feComposite in="SourceGraphic" in2="mask" operator="in" />
      </filter>
      <filter id="rm-wash" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="4" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="30" xChannelSelector="R" yChannelSelector="G" result="shape" />
        <feGaussianBlur in="shape" stdDeviation="1.4" />
      </filter>
      {/* Kitten scale: the original drawing's filters. Each covers only the part it paints (the noise
          is laid out in the drawing's coordinates either way), so moving one part repaints only it. */}
      <filter id="kt-gouache" x="-12%" y="-12%" width="124%" height="124%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="5" xChannelSelector="R" yChannelSelector="G" result="shape" />
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="fine" />
        <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.9 0 0 0 -0.95" result="speck" />
        <feComposite in="speck" in2="shape" operator="in" result="specks" />
        <feComponentTransfer in="specks" result="softSpecks"><feFuncA type="linear" slope="0.22" /></feComponentTransfer>
        <feMerge><feMergeNode in="shape" /><feMergeNode in="softSpecks" /></feMerge>
      </filter>
      <filter id="kt-fur" x="-12%" y="-12%" width="124%" height="124%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="11" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="4" xChannelSelector="R" yChannelSelector="G" result="shape" />
        <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="3" seed="5" result="fine" />
        <feColorMatrix in="fine" type="matrix" values="0 0 0 0 1  0 0 0 0 0.94  0 0 0 0 0.86  2.2 0 0 0 -1.25" result="speck" />
        <feComposite in="speck" in2="shape" operator="in" result="specks" />
        <feComponentTransfer in="specks" result="softSpecks"><feFuncA type="linear" slope="0.08" /></feComponentTransfer>
        <feMerge><feMergeNode in="shape" /><feMergeNode in="softSpecks" /></feMerge>
      </filter>
      <filter id="kt-pencil" x="-12%" y="-12%" width="124%" height="124%">
        <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="9" result="tooth" />
        <feDisplacementMap in="SourceGraphic" in2="tooth" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="line" />
        <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.4 -0.7" result="paper" />
        <feComposite in="line" in2="paper" operator="in" />
      </filter>
      <filter id="kt-drybrush" x="-12%" y="-12%" width="124%" height="124%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.12" numOctaves="2" seed="13" result="bristle" />
        <feColorMatrix in="bristle" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -1.05" result="mask" />
        <feComposite in="SourceGraphic" in2="mask" operator="in" />
      </filter>
      <filter id="kt-wash" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="4" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="26" xChannelSelector="R" yChannelSelector="G" result="shape" />
        <feGaussianBlur in="shape" stdDeviation="1.2" />
      </filter>
      <clipPath id="rm-panes">
        <rect x="862" y="152" width="256" height="282" rx="6" />
      </clipPath>
      <clipPath id="kt-cushion-clip">
        <path d="M96 352C92 314 126 298 172 297L462 293C512 292 536 314 533 352C530 394 506 412 460 414L172 418C126 419 100 394 96 352Z" />
      </clipPath>
    </defs>
  );
}

/**
 * The still parts of the room: wall, floor, the window (sky, branch, curtains, sill, the cat
 * grass), the box's inside and flaps, the cushion, the fridge. `.room-sky`, `.room-sun`,
 * `.room-moon` and `.room-branch` change with the time of day and answer the window.
 */
export function Backdrop() {
  return (
    <svg className="room-backdrop" viewBox={`0 0 ${BOARD.w} ${BOARD.h}`} width={BOARD.w} height={BOARD.h} aria-hidden="true">
      <Filters />
      <rect x="-2000" y="-1000" width="5600" height="3000" fill={C.paper} />
      <path filter="url(#rm-wash)" fill={C.butter} opacity="0.4" d="M720 90C880 60 1180 70 1280 140C1350 200 1340 420 1270 520C1180 620 880 620 760 560C660 500 620 300 640 200C654 140 680 100 720 90Z" />
      <path filter="url(#rm-wash)" fill={C.floor} d="M-2000 648C200 640 1200 640 3600 646L3600 2000L-2000 2000Z" />
      <g filter="url(#rm-pencil)" fill="none" stroke={C.cocoaSoft} strokeLinecap="round">
        <path strokeWidth="2" opacity="0.55" d="M-2000 640C300 636 1100 636 3600 641" />
        <path strokeWidth="1.4" opacity="0.4" d="M-2000 652C300 648 1100 648 3600 653" />
        <path strokeWidth="1.2" opacity="0.22" strokeDasharray="60 26 140 30" d="M-2000 742C300 739 1100 739 3600 743" />
        <path strokeWidth="1.2" opacity="0.18" strokeDasharray="90 40 50 22" d="M-2000 836C300 833 1100 833 3600 837" />
      </g>

      {/* The window, and the light it lets in. */}
      <path className="room-sun" filter="url(#rm-wash)" fill={C.sun} opacity="0.6" d="M760 660L1180 660L1300 900L680 900Z" />
      <g filter="url(#rm-gouache)">
        <rect x="846" y="136" width="288" height="314" rx="12" fill={C.fridge} />
        <rect className="room-sky" x="862" y="152" width="256" height="282" rx="6" fill={C.sky} />
      </g>
      <g clipPath="url(#rm-panes)">
        <g className="room-moon" opacity="0">
          <circle cx="1060" cy="200" r="20" fill={C.butter} />
          <circle cx="1070" cy="194" r="17" fill="#46405A" />
          {[[900, 186], [944, 230], [1010, 262], [1086, 300], [924, 330]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="1.8" fill={C.butter} />)}
        </g>
        <path className="room-cloud" filter="url(#rm-wash)" fill={C.white} opacity="0.7" d="M890 210C920 196 960 200 980 214C1000 206 1032 210 1040 226C1020 236 910 238 890 210Z" />
        <g className="room-branch">
          <path filter="url(#rm-pencil)" fill="none" stroke={C.cocoa} strokeWidth="5" strokeLinecap="round" d="M1124 196C1080 210 1040 236 1000 250C970 260 940 262 910 276" />
          <path filter="url(#rm-pencil)" fill="none" stroke={C.cocoa} strokeWidth="3" strokeLinecap="round" d="M1020 242C1010 222 1012 206 1022 190M966 258C956 280 960 300 972 314" />
          <g filter="url(#rm-gouache)">
            {[
              [1080, 200, -30, C.olive], [1048, 222, 20, C.oliveDeep], [1022, 184, -60, C.olive], [1000, 238, 40, C.oliveLight],
              [972, 318, 10, C.olive], [946, 262, -20, C.oliveDeep], [920, 282, 30, C.olive], [1106, 186, 60, C.oliveLight],
              [1064, 240, 70, C.olive], [988, 216, -40, C.oliveLight],
            ].map(([x, y, r, fill], i) => (
              <ellipse key={i} cx={x as number} cy={y as number} rx="17" ry="8" transform={`rotate(${r} ${x} ${y})`} fill={fill as string} />
            ))}
          </g>
        </g>
      </g>
      <g filter="url(#rm-pencil)" fill="none" stroke={C.cocoa} strokeLinecap="round">
        <rect x="846" y="136" width="288" height="314" rx="12" strokeWidth="2.2" />
        <rect x="862" y="152" width="256" height="282" rx="6" strokeWidth="1.6" opacity="0.8" />
        <path strokeWidth="9" stroke={C.fridge} d="M990 152L990 434M862 292L1118 292" />
        <path strokeWidth="1.6" opacity="0.7" d="M985 152L985 434M995 152L995 434M862 287L1118 287M862 297L1118 297" />
      </g>
      <path className="room-glare" filter="url(#rm-drybrush)" fill="none" stroke={C.white} strokeWidth="10" strokeLinecap="round" opacity="0.6" d="M880 420L932 170M906 424L958 174" />
      <g filter="url(#rm-gouache)">
        <path fill={C.fridge} d="M826 446L1154 446C1160 446 1164 450 1164 456L1164 464C1164 468 1160 470 1156 470L824 470C820 470 816 468 816 464L816 456C816 450 820 446 826 446Z" />
        <path fill={C.fridgeShade} d="M820 464L1160 464L1160 472L820 472Z" />
      </g>
      <path filter="url(#rm-pencil)" fill="none" stroke={C.cocoa} strokeWidth="1.8" strokeLinecap="round" d="M820 448L1160 448M818 470L1162 470" />
      <g filter="url(#rm-gouache)" fill={C.rose}>
        <path d="M806 112C820 108 860 108 878 112C872 200 854 270 864 330C870 380 862 430 850 470C836 474 820 474 810 470C820 420 824 370 816 320C808 250 802 180 806 112Z" />
        <path d="M1174 112C1160 108 1120 108 1102 112C1108 200 1126 270 1116 330C1110 380 1118 430 1130 470C1144 474 1160 474 1170 470C1160 420 1156 370 1164 320C1172 250 1178 180 1174 112Z" />
      </g>
      <g filter="url(#rm-pencil)" fill="none" stroke={C.roseDeep} strokeWidth="1.6" strokeLinecap="round" opacity="0.85">
        <path d="M824 120C828 190 832 250 838 318M842 120C846 200 844 260 850 318M826 340C832 390 828 430 822 466M846 344C850 392 846 432 838 466" />
        <path d="M1156 120C1152 190 1148 250 1142 318M1138 120C1134 200 1136 260 1130 318M1154 340C1148 390 1152 430 1158 466M1134 344C1130 392 1134 432 1142 466" />
        <path stroke={C.terracottaDeep} strokeWidth="3.2" d="M812 326C828 334 850 334 868 324M1168 326C1152 334 1130 334 1112 324" />
      </g>
      <path filter="url(#rm-pencil)" fill="none" stroke={C.cocoa} strokeWidth="3" strokeLinecap="round" d="M784 110L1196 110" />
      <circle cx="784" cy="110" r="5" fill={C.cocoa} />
      <circle cx="1196" cy="110" r="5" fill={C.cocoa} />
      <g>
        <g filter="url(#rm-gouache)">
          <path fill={C.terracotta} d="M882 446L876 412L920 412L914 446Z" />
          <path fill={C.terracottaDeep} d="M872 404L924 404L924 416L872 416Z" />
        </g>
        <g filter="url(#rm-pencil)" fill="none" stroke={C.olive} strokeWidth="3" strokeLinecap="round">
          <path d="M890 404C886 384 880 372 870 364M898 404C898 380 900 364 906 350M906 404C910 386 918 376 930 370M894 404C892 388 892 374 896 360" />
        </g>
      </g>

      {/* The box: its shadow, the dark inside and the flaps (its front is a layer of its own). */}
      <ellipse filter="url(#rm-wash)" cx="262" cy="744" rx="130" ry="12" fill={C.ink} opacity="0.1" />
      <g filter="url(#rm-gouache)">
        <path fill={C.kraftInside} d="M156 610L370 606L360 624L166 628Z" />
        <path fill={C.kraftDeep} d="M156 610L120 560L150 556L176 612Z" />
        <path fill={C.kraftDeep} d="M370 606L418 566L432 586L364 622Z" />
        <path fill={C.kraft} d="M176 612L202 572L330 570L352 608Z" opacity="0.9" />
      </g>
      <path filter="url(#rm-pencil)" fill="none" stroke={C.kraftInside} strokeWidth="1.8" strokeLinecap="round" d="M156 610L120 560L150 556L176 612M370 606L418 566L432 586L364 622M176 612L202 572L330 570L352 608" />

      {/* The cushion, in the kitten drawing's own coordinates. */}
      <g transform={`translate(${KITTEN.left} ${KITTEN.top}) scale(${KITTEN.s}) translate(${-KITTEN.vb.x} ${-KITTEN.vb.y})`}>
        <ellipse filter="url(#kt-wash)" cx="318" cy="424" rx="232" ry="13" fill={C.ink} opacity="0.09" />
        <g filter="url(#kt-gouache)">
          <path fill={C.terracotta} d="M96 352C92 314 126 298 172 297L462 293C512 292 536 314 533 352C530 394 506 412 460 414L172 418C126 419 100 394 96 352Z" />
          <g clipPath="url(#kt-cushion-clip)" fill={C.butter} opacity="0.92">
            {[146, 200, 254, 308, 362, 416, 470].map((x) => (
              <path key={x} d={`M${x} 290C${x + 9} 324 ${x + 10} 384 ${x + 2} 422L${x + 24} 422C${x + 32} 384 ${x + 31} 324 ${x + 22} 290Z`} />
            ))}
          </g>
          <path clipPath="url(#kt-cushion-clip)" fill={C.terracottaDeep} opacity="0.5" d="M92 366C108 402 140 416 174 416L460 412C502 410 528 394 536 362L536 430L92 430Z" />
          <path fill="none" stroke={C.terracottaDeep} strokeWidth="5" strokeLinecap="round" d="M104 334C116 306 142 300 176 300L460 296C500 296 522 310 528 334" />
        </g>
        <path filter="url(#kt-drybrush)" fill="none" stroke={C.butter} strokeWidth="9" strokeLinecap="round" opacity="0.5" d="M150 310C240 304 360 302 470 304" />
        <g filter="url(#kt-pencil)" fill="none" stroke={C.terracottaDeep} strokeWidth="1.5" strokeLinecap="round" opacity="0.8" clipPath="url(#kt-cushion-clip)">
          <path strokeDasharray="18 7" d="M108 384C140 402 200 406 300 405C400 404 480 402 524 380" />
          <path strokeDasharray="12 9" d="M116 394C150 408 210 411 310 410C410 409 476 407 516 392" />
          <path strokeDasharray="8 10" d="M126 402C160 412 220 414 320 413C420 412 470 411 506 400" />
          <path d="M114 306C94 326 94 388 118 412M120 310C104 330 104 384 124 406" />
          <path d="M514 302C532 322 532 386 508 408" />
        </g>
        <g filter="url(#kt-pencil)" stroke={C.terracottaDeep} strokeWidth="2" strokeLinecap="round">
          <path d="M100 360l-16 10M100 364l-14 16M102 368l-8 18" />
          <path d="M530 356l16 8M530 360l14 14M528 366l8 16" />
        </g>
      </g>

      {/* The fridge, its door in two; the note on it is a layer of its own. */}
      <ellipse filter="url(#rm-wash)" cx="1410" cy="770" rx="150" ry="12" fill={C.ink} opacity="0.1" />
      <g filter="url(#rm-gouache)">
        <path fill={C.fridge} d="M1302 120C1302 104 1314 96 1330 96L1506 96C1522 96 1534 104 1534 120L1534 750C1534 760 1526 766 1516 766L1320 766C1310 766 1302 760 1302 750Z" />
        <path fill={C.fridgeShade} d="M1302 120C1302 104 1314 96 1330 96L1340 96L1340 766L1320 766C1310 766 1302 760 1302 750Z" opacity="0.9" />
        <path fill={C.cocoaSoft} d="M1502 176C1506 176 1508 179 1508 183L1508 246C1508 250 1506 253 1502 253C1498 253 1496 250 1496 246L1496 183C1496 179 1498 176 1502 176Z" />
        <path fill={C.cocoaSoft} d="M1502 336C1506 336 1508 339 1508 343L1508 462C1508 466 1506 469 1502 469C1498 469 1496 466 1496 462L1496 343C1496 339 1498 336 1502 336Z" />
        <path fill={C.fridgeShade} d="M1318 766L1340 766L1340 778L1322 778Z" />
        <path fill={C.fridgeShade} d="M1496 766L1518 766L1514 778L1496 778Z" />
      </g>
      <g filter="url(#rm-pencil)" fill="none" stroke={C.cocoa} strokeLinecap="round">
        <path strokeWidth="2.2" d="M1302 120C1302 104 1314 96 1330 96L1506 96C1522 96 1534 104 1534 120L1534 750C1534 760 1526 766 1516 766L1320 766C1310 766 1302 760 1302 750Z" />
        <path strokeWidth="1.8" d="M1302 300L1534 300M1302 306L1534 306" opacity="0.7" />
      </g>
      <path filter="url(#rm-drybrush)" fill="none" stroke={C.white} strokeWidth="12" strokeLinecap="round" opacity="0.7" d="M1358 130L1358 280M1358 330L1358 740" />
    </svg>
  );
}

/** A layer's SVG: its viewBox is its rectangle on the board (or in the kitten's coordinates). */
function Layer({ vb, children }: { vb: string; children: React.ReactNode }) {
  return (
    <svg viewBox={vb} width="100%" height="100%" overflow="visible" aria-hidden="true">
      {children}
    </svg>
  );
}


type P2 = [number, number];
const along = (p: P2, deg: number, l: number): P2 => [p[0] + Math.cos((deg * Math.PI) / 180) * l, p[1] + Math.sin((deg * Math.PI) / 180) * l];
/**
 * One foreleg: shoulder S, elbow E, wrist W, toe tip T, painted straight out at `drawn` (world
 * angles, degrees: the reach she lands on a toy with) and folded at rest to `rest`. `turn` is what
 * each piece is turned by to fold it; `restE`/`restW` are where the folded joints sit (the pivots
 * for animating them).
 */
const leg = (S: P2, drawn: [number, number, number], lens: [number, number, number], rest: [number, number, number]) => {
  const E = along(S, drawn[0], lens[0]);
  const W = along(E, drawn[1], lens[1]);
  const T = along(W, drawn[2], lens[2]);
  const restE = along(S, rest[0], lens[0]);
  const restW = along(restE, rest[1], lens[1]);
  return { S, E, W, T, drawn, restE, restW, turn: rest.map((r, i) => r - drawn[i]) as [number, number, number] };
};
/**
 * Her forelegs, at a kitten's proportions. At rest the upper arms hang over the front of the
 * cushion, the forearms lie along it and the paws are tucked under her chin: nothing reaches out
 * until she means it to.
 */
export const LEGS = {
  near: leg([446, 326], [27, 29, 20], [44, 46, 30], [80, -4, 12]),
  far: leg([430, 316], [27, 29, 22], [42, 44, 26], [74, -6, 8]),
};

/** A limb segment: a capsule through kt-fur (filled, so the filter region keeps its round ends). */
function Seg({ a, b, w, color, light }: { a: P2; b: P2; w: number; color: string; light?: boolean }) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const n = [u[1], -u[0]];
  const at = (p: P2, al: number, up: number) => `${(p[0] + u[0] * al + n[0] * up).toFixed(1)} ${(p[1] + u[1] * al + n[1] * up).toFixed(1)}`;
  const r = w / 2;
  return (
    <>
      <g filter="url(#kt-fur)" fill={color}>
        <circle cx={a[0]} cy={a[1]} r={r} />
        <circle cx={b[0]} cy={b[1]} r={r} />
        <path d={`M${at(a, 0, r)}L${at(b, 0, r)}L${at(b, 0, -r)}L${at(a, 0, -r)}Z`} />
      </g>
      {light && <path filter="url(#kt-drybrush)" fill="none" stroke={C.furHighlight} strokeWidth="4" strokeLinecap="round" opacity="0.55" d={`M${at(a, w * 0.25, w * 0.27)}L${at(b, -w * 0.2, w * 0.24)}`} />}
    </>
  );
}

/**
 * A foreleg as three jointed groups, `k-{side}` (upper arm, pivots at the shoulder) holding
 * `k-{side}-fore` (pivots at the folded elbow) holding `k-{side}-paw` (pivots at the folded wrist).
 * The animated groups carry no transform of their own; the fold is on the static group inside each.
 * The near paw's pads are `k-pads`, so they can go when the paw folds back under her to sleep.
 */
function Foreleg({ side }: { side: 'near' | 'far' }) {
  const g = LEGS[side];
  const isNear = side === 'near';
  const color = isNear ? C.fur : C.furFar;
  const [tu, tf, tp] = g.turn;
  const p = (a: P2) => `${a[0].toFixed(2)} ${a[1].toFixed(2)}`;
  const P = along(g.W, g.drawn[2], isNear ? 15 : 13);
  const toe = (dx: number, dy: number, r: number) => <circle cx={(P[0] + dx).toFixed(1)} cy={(P[1] + dy).toFixed(1)} r={r} />;
  return (
    <g className={`k-${side}`} opacity="0">
      <g transform={`rotate(${tu.toFixed(3)} ${p(g.S)})`}>
        <Seg a={g.S} b={g.E} w={isNear ? 31 : 25} color={color} light={isNear} />
      </g>
      <g className={`k-${side}-fore`}>
        <g transform={`translate(${(g.restE[0] - g.E[0]).toFixed(2)} ${(g.restE[1] - g.E[1]).toFixed(2)}) rotate(${tf.toFixed(3)} ${p(g.E)})`}>
          <Seg a={g.E} b={g.W} w={isNear ? 25 : 21} color={color} light={isNear} />
        </g>
        <g className={`k-${side}-paw`}>
          <g transform={`translate(${(g.restW[0] - g.W[0]).toFixed(2)} ${(g.restW[1] - g.W[1]).toFixed(2)}) rotate(${tp.toFixed(3)} ${p(g.W)})`}>
            <g filter="url(#kt-fur)" fill={color}>
              <circle cx={g.W[0].toFixed(1)} cy={g.W[1].toFixed(1)} r={isNear ? 12 : 10} />
              <ellipse cx={P[0].toFixed(1)} cy={P[1].toFixed(1)} rx={isNear ? 16 : 13} ry={isNear ? 11 : 8.5} transform={`rotate(${g.drawn[2]} ${p(P)})`} />
              {isNear && (
                <>
                  {toe(12, -6, 5.5)}
                  {toe(15, 3, 5.5)}
                  {toe(11, 11, 5)}
                </>
              )}
            </g>
            {isNear && (
              <g className="k-pads" filter="url(#kt-gouache)" fill={C.rosePad} opacity="0.85">
                <ellipse cx={(P[0] + 1).toFixed(1)} cy={(P[1] + 4).toFixed(1)} rx="5.5" ry="4" transform={`rotate(${g.drawn[2]} ${p([P[0] + 1, P[1] + 4])})`} />
                {toe(11, -4, 2.2)}
                {toe(14, 3, 2.2)}
                {toe(10, 9, 2)}
              </g>
            )}
          </g>
        </g>
      </g>
    </g>
  );
}

/**
 * The kitten, as a puppet: `k-all` (the whole of her, for crouching, stretching and flipping),
 * `k-tail`, `k-body`, `k-head` (with `k-eyes`, `k-pupils`, `k-happy`, `k-sleep`), the forelegs
 * (`k-near` and `k-far`, see Foreleg), `k-z`.
 *
 * Painted as she is when you arrive: asleep, a flat loaf (tipped back 12° to lie level, head
 * drooped, eyes shut, legs tucked out of sight, z's). The room's play wakes her.
 */
export function Kitten() {
  const { x, y, w, h } = KITTEN.vb;
  return (
    <Layer vb={`${x} ${y} ${w} ${h}`}>
      <g className="k-all" transform="rotate(-12 375 330)">
        <g className="k-tail">
          <path filter="url(#kt-fur)" fill="none" stroke={C.fur} strokeWidth="17" strokeLinecap="round" d="M240 214C210 196 196 164 206 134C214 110 240 104 250 122" />
          <path filter="url(#kt-drybrush)" fill="none" stroke={C.furHighlight} strokeWidth="4" strokeLinecap="round" opacity="0.6" d="M212 150C210 132 220 118 236 116" />
        </g>
        <Foreleg side="far" />
        <g className="k-body">
          <g filter="url(#kt-fur)" fill={C.furFar}>
            <path d="M252 236C248 258 246 280 248 298C250 306 262 307 266 302C268 290 270 270 270 250Z" />
          </g>
          <g filter="url(#kt-fur)" fill={C.fur}>
            <path d="M236 252C228 218 248 196 276 198C300 199 318 212 330 224C360 236 392 250 414 258C430 263 440 266 448 268L458 322C436 330 404 322 372 310C344 300 322 296 306 300L296 296C280 290 262 288 252 280C242 272 238 262 236 252Z" />
            <path d="M282 222C310 224 326 248 324 272C323 286 322 294 326 300C330 306 324 311 310 310C300 309 298 302 300 294C298 272 292 248 282 222Z" />
            <path d="M424 258C430 292 438 318 462 330C484 338 506 330 516 314L498 286Z" />
          </g>
          <g filter="url(#kt-drybrush)" fill="none" stroke={C.furHighlight} strokeLinecap="round" opacity="0.6">
            <path strokeWidth="7" d="M284 216C320 224 366 244 410 262" />
            <path strokeWidth="5" d="M292 230C308 238 318 252 318 270" />
          </g>
          <g filter="url(#kt-pencil)" fill="none" stroke={C.furLight} strokeWidth="1.4" strokeLinecap="round" opacity="0.9">
            <path d="M300 300C304 304 312 305 318 303M252 302C256 305 262 305 266 302" />
            <path d="M262 268C262 282 262 292 264 300" />
            <path d="M440 300C446 312 452 320 460 326M432 286C436 298 440 306 446 314" />
          </g>
          {/* Asleep she's a loaf: back feet and forelegs tucked away, a plump belly resting on the
              cushion, a soft bulge under her chin where the folded paws are. Shown when she naps. */}
          <g className="k-loaf">
            <path filter="url(#kt-fur)" fill={C.fur} d="M238 252C234 284 244 304 266 312C300 318 340 322 378 330C416 338 450 348 482 350C506 351 522 342 520 328C518 314 506 306 490 302L300 286Z" />
            <path filter="url(#kt-drybrush)" fill="none" stroke={C.furHighlight} strokeWidth="4" strokeLinecap="round" opacity="0.45" d="M470 336C484 340 498 340 508 334" />
            <path filter="url(#kt-pencil)" fill="none" stroke={C.furLight} strokeWidth="1.4" strokeLinecap="round" opacity="0.9" d="M452 342C468 348 492 350 510 342M262 304C272 310 286 312 298 313" />
          </g>
        </g>
        <g className="k-head" transform="rotate(9 446 300)">
          <g filter="url(#kt-fur)" fill={C.fur}>
            <path d="M424 254C416 228 414 206 420 186C438 196 454 212 468 232Z" />
            <path d="M482 230C496 214 514 202 532 196C532 218 528 242 520 262Z" />
            <path d="M418 266C416 236 440 222 470 224C504 226 528 246 528 276C528 300 514 320 490 326C470 330 446 326 432 314C422 304 418 288 418 266Z" />
          </g>
          <g filter="url(#kt-gouache)" fill={C.rosePad} opacity="0.72">
            <path d="M430 240C426 224 426 210 428 200C440 208 450 218 458 230Z" />
            <path d="M492 232C502 222 514 214 524 210C524 226 520 240 514 252Z" />
          </g>
          <g filter="url(#kt-pencil)" stroke={C.butter} strokeWidth="1.3" strokeLinecap="round" opacity="0.8">
            <path d="M436 238L429 220M442 236L439 216M448 234L449 220" />
            <path d="M500 238L511 222M506 242L518 230M510 248L520 240" />
          </g>
          <g className="k-eyes" opacity="0">
            <ellipse cx="450" cy="268" rx="11" ry="12.5" transform="rotate(12 450 268)" fill={C.eye} />
            <ellipse cx="492" cy="277" rx="11" ry="12.5" transform="rotate(12 492 277)" fill={C.eye} />
            <g className="k-pupils">
              <ellipse cx="454" cy="273" rx="4.6" ry="9" transform="rotate(12 454 273)" fill={C.pupil} />
              <ellipse cx="496" cy="282" rx="4.6" ry="9" transform="rotate(12 496 282)" fill={C.pupil} />
              <circle cx="447" cy="263" r="2.6" fill={C.paper} />
              <circle cx="489" cy="272" r="2.6" fill={C.paper} />
            </g>
          </g>
          <g className="k-happy" opacity="0" fill="none" stroke={C.eye} strokeWidth="3.2" strokeLinecap="round">
            <path d="M440 272C444 263 456 262 461 271" />
            <path d="M482 281C486 272 498 271 503 280" />
          </g>
          <g className="k-sleep" fill="none" stroke={C.furHighlight} strokeWidth="3" strokeLinecap="round">
            <path d="M440 268C444 275 456 276 461 269" />
            <path d="M482 277C486 284 498 285 503 278" />
          </g>
          <path fill={C.rosePad} d="M472 298L484 300L476 308Z" />
          <path filter="url(#kt-pencil)" fill="none" stroke={C.furHighlight} strokeWidth="1.6" strokeLinecap="round" d="M476 308L474 313M474 313C470 317 465 316 463 313M474 313C477 318 482 318 485 316" />
          <g filter="url(#kt-pencil)" stroke={C.butter} strokeWidth="1.2" strokeLinecap="round" opacity="0.85">
            <path d="M456 306L414 298M456 310L416 314M458 314L422 330" />
            <path d="M494 314L538 312M492 318L534 330M490 322L522 344" />
          </g>
          <path filter="url(#kt-drybrush)" fill="none" stroke={C.furHighlight} strokeWidth="5" strokeLinecap="round" opacity="0.6" d="M444 242C458 236 476 236 492 242" />
        </g>
        <Foreleg side="near" />
        {/* placed for her level sleeping pose (k-all tipped back 12°), so they rise just right of her ear */}
        <g className="k-z" fill={C.cocoa} fontFamily="Fraunces_400Regular, Georgia, serif">
          <text x="562" y="251" fontSize="22">z</text>
          <text x="589" y="232" fontSize="27">z</text>
          <text x="620" y="210" fontSize="33">z</text>
        </g>
      </g>
    </Layer>
  );
}

/** The toy mouse: olive felt, rose ear and nose, butter stitches, a string tail. */
export function Mouse() {
  return (
    <Layer vb="560 400 136 58">
      <ellipse filter="url(#kt-wash)" cx="612" cy="450" rx="40" ry="6" fill={C.ink} opacity="0.1" />
      <g className="toy-body">
        <g filter="url(#kt-gouache)">
          <path fill={C.olive} d="M578 446C574 424 596 410 622 416C642 421 652 436 648 448L582 450C579 450 578 448 578 446Z" />
          <circle cx="604" cy="414" r="10" fill={C.oliveDeep} />
          <circle cx="604" cy="415" r="5.5" fill={C.rosePad} />
          <circle cx="576" cy="444" r="3.4" fill={C.rosePad} />
        </g>
        <circle cx="592" cy="432" r="2.4" fill={C.ink} />
        <path filter="url(#kt-pencil)" fill="none" stroke={C.butter} strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" d="M592 422C610 416 632 420 642 434" />
        <path filter="url(#kt-pencil)" fill="none" stroke={C.cocoa} strokeWidth="2.4" strokeLinecap="round" d="M648 446C664 444 672 430 664 422C656 416 648 428 660 436C672 444 684 440 688 430" />
      </g>
    </Layer>
  );
}

/** A ball of olive yarn with a loose end; `toy-body` is the part that rolls. */
export function Yarn() {
  return (
    <Layer vb="406 700 92 84">
      <ellipse filter="url(#rm-wash)" cx="452" cy="776" rx="36" ry="5.5" fill={C.ink} opacity="0.1" />
      <g className="toy-body">
        <circle filter="url(#rm-gouache)" cx="452" cy="742" r="32" fill={C.olive} />
        <g filter="url(#rm-pencil)" fill="none" stroke={C.oliveDeep} strokeWidth="1.8" strokeLinecap="round">
          <path d="M424 728C440 716 466 714 482 728M422 744C442 730 470 728 484 746M428 760C448 748 472 748 480 762" />
          <path d="M440 714C432 734 436 758 450 772M462 712C472 732 470 756 458 774" />
        </g>
      </g>
      <path filter="url(#rm-pencil)" fill="none" stroke={C.olive} strokeWidth="2.6" strokeLinecap="round" d="M478 766C486 774 496 776 506 773" />
    </Layer>
  );
}

/** The feather wand: a cocoa stick, a string, a tuft of feathers (`wand-tuft` swings). */
export function Wand() {
  return (
    <Layer vb="190 760 450 100">
      <path filter="url(#rm-gouache)" fill={C.cocoa} d="M196 818C194 822 196 826 200 826L470 852C474 852 476 848 474 845L470 842L200 816Z" />
      <path filter="url(#rm-drybrush)" fill="none" stroke={C.cocoaSoft} strokeWidth="2.4" strokeLinecap="round" opacity="0.7" d="M206 819L462 843" />
      <g className="wand-tuft">
        <path filter="url(#rm-pencil)" fill="none" stroke={C.cocoaSoft} strokeWidth="1.6" strokeLinecap="round" d="M470 848C500 860 520 830 540 820" />
        <g filter="url(#rm-gouache)">
          <path fill={C.terracotta} d="M540 820C560 792 600 782 630 790C606 808 574 822 540 820Z" />
          <path fill={C.butter} d="M540 820C568 814 608 822 630 840C600 846 566 838 540 820Z" />
          <path fill={C.roseDeep} d="M540 820C554 800 576 772 604 764C594 790 568 812 540 820Z" />
        </g>
        <g filter="url(#rm-pencil)" fill="none" stroke={C.terracottaDeep} strokeWidth="1.1" strokeLinecap="round" opacity="0.8">
          <path d="M558 810L570 796M574 806L590 792M592 800L606 792M560 826L574 836M580 828L598 838M566 800L576 784M580 792L592 776" />
        </g>
      </g>
    </Layer>
  );
}

/** A butter mug with a terracotta band, on the sill. */
export function Mug() {
  return (
    <Layer vb="1100 400 70 50">
      <g filter="url(#rm-gouache)">
        <path fill={C.butter} d="M1104 446L1106 410C1106 406 1110 404 1114 404L1142 404C1146 404 1150 406 1150 410L1152 446Z" />
        <path fill={C.terracotta} d="M1106 420L1150 420L1150 428L1106 428Z" />
      </g>
      <path filter="url(#rm-pencil)" fill="none" stroke={C.cocoa} strokeWidth="1.8" strokeLinecap="round" d="M1104 446L1106 410C1106 406 1110 404 1114 404L1142 404C1146 404 1150 406 1150 410L1152 446M1150 414C1164 414 1166 432 1151 434" />
    </Layer>
  );
}

/** The box's front face: in front of her when she's inside. */
export function BoxFront() {
  return (
    <Layer vb="150 600 230 150">
      <path filter="url(#rm-gouache)" fill={C.kraft} d="M160 622L364 618L358 738L168 742Z" />
      <g filter="url(#rm-pencil)" fill="none" stroke={C.kraftInside} strokeWidth="1.8" strokeLinecap="round">
        <path d="M160 622L364 618L358 738L168 742Z" />
        <path opacity="0.6" strokeDasharray="22 10" d="M262 622L262 740" />
        <path opacity="0.5" d="M190 690C230 694 290 694 334 690" />
      </g>
      <path filter="url(#rm-drybrush)" fill="none" stroke={C.butter} strokeWidth="8" strokeLinecap="round" opacity="0.4" d="M176 636C220 634 300 632 350 632" />
    </Layer>
  );
}

/** Mocha's note on the fridge door, under the caramel magnet. */
export function Note({ when, what }: { when: string; what: string }) {
  return (
    <Layer vb="1318 318 180 196">
      <g transform="rotate(-3 1406 420)">
        <rect filter="url(#rm-wash)" x="1340" y="352" width="140" height="150" fill={C.ink} opacity="0.12" />
        <rect filter="url(#rm-gouache)" x="1332" y="342" width="140" height="150" fill={C.white} />
        <foreignObject x="1340" y="362" width="124" height="128">
          <div className="room-note-text">
            <span className="room-note-time">{when}</span>
            <span className="room-note-what">{what}</span>
            <span className="room-note-from">Mocha</span>
          </div>
        </foreignObject>
      </g>
      <g className="room-magnet">
        <ellipse cx="1405" cy="350" rx="16" ry="5" fill={C.ink} opacity="0.18" />
        <circle cx="1402" cy="341" r="15" fill={C.magnet} />
        <path fill="none" stroke={C.white} strokeWidth="3" strokeLinecap="round" opacity="0.5" d="M1394 334C1397 330 1402 329 1406 330" />
        <path fill="none" stroke={C.ink} strokeWidth="2" opacity="0.15" d="M1390 348C1396 354 1408 354 1414 348" />
      </g>
    </Layer>
  );
}
