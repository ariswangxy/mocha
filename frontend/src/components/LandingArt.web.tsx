/**
 * The landing page's illustration, drawn for this page: a black kitten in a long stretch across a
 * terracotta striped cushion, front paws reaching for a toy mouse on the floor. Gouache is a
 * displacement filter that roughens every edge plus a grain that mottles the fills; the coloured
 * pencil is fine strokes through a grainier filter (fur, stripes' shading, the mouse's stitches).
 * No frame and no ground plane: a loose butter wash and soft floor shadows sit straight on the
 * paper. Web only (plain SVG and CSS); the tail and reaching paw move only while it's on screen.
 */

const C = {
  fur: '#2A1C17',
  furFar: '#1C130F',
  furLight: '#56423A',
  furHighlight: '#7A665C',
  eye: '#C8B65A',
  pupil: '#170F0C',
  rose: '#C98676',
  terracotta: '#D97745',
  terracottaDeep: '#B45E35',
  butter: '#FFF0D5',
  olive: '#838754',
  oliveDeep: '#666A3F',
  cocoa: '#553628',
  ink: '#382219',
};

export function KittenScene({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="40 88 656 376" role="img" aria-labelledby="kitten-title">
      <title id="kitten-title">A black kitten stretching across a striped cushion, reaching for a toy mouse</title>
      <defs>
        {/* Gouache: wobbled edges, then a mottled dry-brush grain inside the shape. */}
        <filter id="gouache" filterUnits="userSpaceOnUse" x="0" y="60" width="740" height="440">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="5" xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="fine" />
          <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.9 0 0 0 -0.95" result="speck" />
          <feComposite in="speck" in2="shape" operator="in" result="specks" />
          <feComponentTransfer in="specks" result="softSpecks"><feFuncA type="linear" slope="0.22" /></feComponentTransfer>
          <feMerge><feMergeNode in="shape" /><feMergeNode in="softSpecks" /></feMerge>
        </filter>
        {/* The same on black fur, where the grain shows as lighter flecks. */}
        <filter id="gouacheFur" filterUnits="userSpaceOnUse" x="0" y="60" width="740" height="440">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="11" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="4" xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="3" seed="5" result="fine" />
          <feColorMatrix in="fine" type="matrix" values="0 0 0 0 1  0 0 0 0 0.94  0 0 0 0 0.86  2.2 0 0 0 -1.25" result="speck" />
          <feComposite in="speck" in2="shape" operator="in" result="specks" />
          <feComponentTransfer in="specks" result="softSpecks"><feFuncA type="linear" slope="0.08" /></feComponentTransfer>
          <feMerge><feMergeNode in="shape" /><feMergeNode in="softSpecks" /></feMerge>
        </filter>
        {/* Coloured pencil: a slightly broken, grainy line. */}
        <filter id="pencil" filterUnits="userSpaceOnUse" x="0" y="60" width="740" height="440">
          <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="9" result="tooth" />
          <feDisplacementMap in="SourceGraphic" in2="tooth" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="line" />
          <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.4 -0.7" result="paper" />
          <feComposite in="line" in2="paper" operator="in" />
        </filter>
        {/* Dry brush: a stroke that breaks up as the bristles run out of paint. */}
        <filter id="drybrush" filterUnits="userSpaceOnUse" x="0" y="60" width="740" height="440">
          <feTurbulence type="fractalNoise" baseFrequency="0.9 0.12" numOctaves="2" seed="13" result="bristle" />
          <feColorMatrix in="bristle" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -1.05" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" />
        </filter>
        {/* A loose wash with a soft, uneven edge. */}
        <filter id="wash" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="4" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="26" xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feGaussianBlur in="shape" stdDeviation="1.2" />
        </filter>
        <clipPath id="cushion-clip">
          <path d="M96 352C92 314 126 298 172 297L462 293C512 292 536 314 533 352C530 394 506 412 460 414L172 418C126 419 100 394 96 352Z" />
        </clipPath>
      </defs>

      {/* The wash behind the scene and the shadows it casts on the floor. */}
      <path filter="url(#wash)" fill={C.butter} d="M70 300C80 180 210 120 330 132C470 146 600 200 612 300C622 392 540 452 360 452C190 452 62 408 70 300Z" />
      <ellipse filter="url(#wash)" cx="318" cy="424" rx="232" ry="13" fill={C.ink} opacity="0.09" />
      <ellipse filter="url(#wash)" cx="610" cy="448" rx="42" ry="6" fill={C.ink} opacity="0.1" />

      {/* The cushion, a bolster: terracotta, butter stripes wrapping round it, its underside in shadow. */}
      <g filter="url(#gouache)">
        <path fill={C.terracotta} d="M96 352C92 314 126 298 172 297L462 293C512 292 536 314 533 352C530 394 506 412 460 414L172 418C126 419 100 394 96 352Z" />
        <g clipPath="url(#cushion-clip)" fill={C.butter} opacity="0.92">
          {[146, 200, 254, 308, 362, 416, 470].map((x) => (
            <path key={x} d={`M${x} 290C${x + 9} 324 ${x + 10} 384 ${x + 2} 422L${x + 24} 422C${x + 32} 384 ${x + 31} 324 ${x + 22} 290Z`} />
          ))}
        </g>
        <path clipPath="url(#cushion-clip)" fill={C.terracottaDeep} opacity="0.5" d="M92 366C108 402 140 416 174 416L460 412C502 410 528 394 536 362L536 430L92 430Z" />
        <path fill="none" stroke={C.terracottaDeep} strokeWidth="5" strokeLinecap="round" d="M104 334C116 306 142 300 176 300L460 296C500 296 522 310 528 334" />
      </g>
      {/* Pencil: a dry-brush light along the top, hatching that follows the roundness underneath, the ends turning away. */}
      <path filter="url(#drybrush)" fill="none" stroke={C.butter} strokeWidth="9" strokeLinecap="round" opacity="0.5" d="M150 310C240 304 360 302 470 304" />
      <g filter="url(#pencil)" fill="none" stroke={C.terracottaDeep} strokeWidth="1.5" strokeLinecap="round" opacity="0.8" clipPath="url(#cushion-clip)">
        <path strokeDasharray="18 7" d="M108 384C140 402 200 406 300 405C400 404 480 402 524 380" />
        <path strokeDasharray="12 9" d="M116 394C150 408 210 411 310 410C410 409 476 407 516 392" />
        <path strokeDasharray="8 10" d="M126 402C160 412 220 414 320 413C420 412 470 411 506 400" />
        <path d="M114 306C94 326 94 388 118 412M120 310C104 330 104 384 124 406" />
        <path d="M514 302C532 322 532 386 508 408" />
      </g>
      {/* A tassel at each end. */}
      <g filter="url(#pencil)" stroke={C.terracottaDeep} strokeWidth="2" strokeLinecap="round">
        <path d="M100 360l-16 10M100 364l-14 16M102 368l-8 18" />
        <path d="M530 356l16 8M530 360l14 14M528 366l8 16" />
      </g>

      {/* The toy mouse: olive felt, a rose ear and nose, butter stitches, a string tail. */}
      <g className="lp-mouse">
        <g filter="url(#gouache)">
          <path fill={C.olive} d="M578 446C574 424 596 410 622 416C642 421 652 436 648 448L582 450C579 450 578 448 578 446Z" />
          <circle cx="604" cy="414" r="10" fill={C.oliveDeep} />
          <circle cx="604" cy="415" r="5.5" fill={C.rose} />
          <circle cx="576" cy="444" r="3.4" fill={C.rose} />
        </g>
        <circle cx="592" cy="432" r="2.4" fill={C.ink} />
        <path filter="url(#pencil)" fill="none" stroke={C.butter} strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" d="M592 422C610 416 632 420 642 434" />
        <path filter="url(#pencil)" fill="none" stroke={C.cocoa} strokeWidth="2.4" strokeLinecap="round" d="M648 446C664 444 672 430 664 422C656 416 648 428 660 436C672 444 684 440 688 430" />
      </g>

      {/* The tail, up and curled like a question mark. */}
      <g className="lp-tail">
        <path filter="url(#gouacheFur)" fill="none" stroke={C.fur} strokeWidth="17" strokeLinecap="round" d="M240 214C210 196 196 164 206 134C214 110 240 104 250 122" />
      </g>

      {/* The far legs, a shade deeper, behind everything else. */}
      <g filter="url(#gouacheFur)" fill={C.furFar}>
        <path d="M252 236C248 258 246 280 248 298C250 306 262 307 266 302C268 290 270 270 270 250Z" />
        <path d="M426 304C468 318 506 340 538 364C548 372 552 380 546 386C540 390 532 386 526 380C496 360 462 342 424 330Z" />
        <ellipse cx="548" cy="382" rx="13" ry="8.5" transform="rotate(32 548 382)" />
      </g>

      {/* Body: the haunch up on the cushion, back sloping to the shoulders, a chest under the head. */}
      <g filter="url(#gouacheFur)" fill={C.fur}>
        <path d="M236 252C228 218 248 196 276 198C300 199 318 212 330 224C360 236 392 250 414 258C430 263 440 266 448 268L458 322C436 330 404 322 372 310C344 300 322 296 306 300L296 296C280 290 262 288 252 280C242 272 238 262 236 252Z" />
        <path d="M282 222C310 224 326 248 324 272C323 286 322 294 326 300C330 306 324 311 310 310C300 309 298 302 300 294C298 272 292 248 282 222Z" />
        <path d="M424 258C430 292 438 318 462 330C484 338 506 330 516 314L498 286Z" />
      </g>

      {/* Head, big as a kitten's: curved ears with tufts, round cheeks, eyes on the mouse. */}
      <g filter="url(#gouacheFur)" fill={C.fur}>
        <path d="M424 254C416 228 414 206 420 186C438 196 454 212 468 232Z" />
        <path d="M482 230C496 214 514 202 532 196C532 218 528 242 520 262Z" />
        <path d="M418 266C416 236 440 222 470 224C504 226 528 246 528 276C528 300 514 320 490 326C470 330 446 326 432 314C422 304 418 288 418 266Z" />
      </g>
      <g filter="url(#gouache)" fill={C.rose} opacity="0.72">
        <path d="M430 240C426 224 426 210 428 200C440 208 450 218 458 230Z" />
        <path d="M492 232C502 222 514 214 524 210C524 226 520 240 514 252Z" />
      </g>
      <g filter="url(#pencil)" stroke={C.butter} strokeWidth="1.3" strokeLinecap="round" opacity="0.8">
        <path d="M436 238L429 220M442 236L439 216M448 234L449 220" />
        <path d="M500 238L511 222M506 242L518 230M510 248L520 240" />
      </g>
      <g className="lp-eyes">
        <ellipse cx="450" cy="268" rx="11" ry="12.5" transform="rotate(12 450 268)" fill={C.eye} />
        <ellipse cx="492" cy="277" rx="11" ry="12.5" transform="rotate(12 492 277)" fill={C.eye} />
        <ellipse cx="454" cy="273" rx="4.6" ry="9" transform="rotate(12 454 273)" fill={C.pupil} />
        <ellipse cx="496" cy="282" rx="4.6" ry="9" transform="rotate(12 496 282)" fill={C.pupil} />
        <circle cx="447" cy="263" r="2.6" fill="#FFF9F0" />
        <circle cx="489" cy="272" r="2.6" fill="#FFF9F0" />
      </g>
      <path fill={C.rose} d="M472 298L484 300L476 308Z" />
      <path filter="url(#pencil)" fill="none" stroke={C.furHighlight} strokeWidth="1.6" strokeLinecap="round" d="M476 308L474 313M474 313C470 317 465 316 463 313M474 313C477 318 482 318 485 316" />
      <g filter="url(#pencil)" stroke={C.butter} strokeWidth="1.2" strokeLinecap="round" opacity="0.85">
        <path d="M456 306L414 298M456 310L416 314M458 314L422 330" />
        <path d="M494 314L538 312M492 318L534 330M490 322L522 344" />
      </g>

      {/* Near foreleg, reaching furthest: it tapers to the wrist and opens into a paw, toes and pads toward the mouse. */}
      <g className="lp-paw">
        <g filter="url(#gouacheFur)" fill={C.fur}>
          <path d="M444 312C486 326 526 352 558 376L552 402C520 384 486 366 442 348Z" />
          <ellipse cx="568" cy="394" rx="16" ry="11" transform="rotate(28 568 394)" />
          <circle cx="580" cy="387" r="5.5" />
          <circle cx="584" cy="396" r="5.5" />
          <circle cx="580" cy="405" r="5" />
        </g>
        <g filter="url(#gouache)" fill={C.rose} opacity="0.85">
          <ellipse cx="569" cy="399" rx="5.5" ry="4" transform="rotate(28 569 399)" />
          <circle cx="579" cy="389" r="2.2" />
          <circle cx="582" cy="397" r="2.2" />
          <circle cx="578" cy="404" r="2" />
        </g>
      </g>

      {/* Light: a dry-brush pass where the light catches her back, crown, haunch and the reaching leg. */}
      <g filter="url(#drybrush)" fill="none" stroke={C.furHighlight} strokeLinecap="round" opacity="0.6">
        <path strokeWidth="7" d="M284 216C320 224 366 244 410 262" />
        <path strokeWidth="5" d="M444 242C458 236 476 236 492 242" />
        <path strokeWidth="5" d="M292 230C308 238 318 252 318 270" />
        <path strokeWidth="4" d="M454 320C490 334 522 354 548 374" />
        <path strokeWidth="4" d="M212 150C210 132 220 118 236 116" />
      </g>
      {/* Pencil fur along the edges. */}
      <g filter="url(#pencil)" fill="none" stroke={C.furLight} strokeWidth="1.4" strokeLinecap="round" opacity="0.9">
        <path d="M300 300C304 304 312 305 318 303M252 302C256 305 262 305 266 302" />
        <path d="M262 268C262 282 262 292 264 300" />
        <path d="M440 300C446 312 452 320 460 326M432 286C436 298 440 306 446 314" />
      </g>
    </svg>
  );
}

/** The scene's few movements, paused off screen and under reduced motion. */
export const LANDING_ART_CSS = `
.lp-tail { transform-box: fill-box; transform-origin: 85% 95%; }
.lp-paw { transform-box: fill-box; transform-origin: 0% 20%; }
.lp-mouse { transform-box: fill-box; transform-origin: 50% 100%; }
.lp-eyes { transform-box: fill-box; transform-origin: 50% 50%; }
.lp-art.is-live .lp-tail { animation: lp-tail 5.2s ease-in-out infinite; }
.lp-art.is-live .lp-paw { animation: lp-paw 4.6s cubic-bezier(0.45, 0, 0.25, 1) 1.2s infinite; }
.lp-art.is-live .lp-mouse { animation: lp-mouse 4.6s ease-in-out 1.2s infinite; }
.lp-art.is-live .lp-eyes { animation: lp-blink 6.4s ease-in-out 2s infinite; }
@keyframes lp-tail { 0%, 100% { transform: rotate(0deg); } 40% { transform: rotate(-7deg); } 70% { transform: rotate(3deg); } }
@keyframes lp-paw { 0%, 62%, 100% { transform: rotate(0deg) translate(0, 0); } 72% { transform: rotate(-2.5deg) translate(6px, -3px); } 82% { transform: rotate(0.5deg) translate(1px, 0); } }
@keyframes lp-mouse { 0%, 66%, 100% { transform: translateX(0) rotate(0deg); } 74% { transform: translateX(5px) rotate(3deg); } 84% { transform: translateX(3px) rotate(0deg); } }
@keyframes lp-blink { 0%, 94%, 100% { transform: scaleY(1); } 96.5% { transform: scaleY(0.1); } }
@media (prefers-reduced-motion: reduce) {
  .lp-art.is-live .lp-tail, .lp-art.is-live .lp-paw, .lp-art.is-live .lp-mouse, .lp-art.is-live .lp-eyes { animation: none; }
}
`;
