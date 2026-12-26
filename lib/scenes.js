// A landmark for each city card. Drawn in one colour at different strengths, so a card can
// recolour its scene. Cards crop the sides, so the landmark stays between x=34 and x=126.

// Everything that moves only slides, turns or fades, which is cheap to draw. With motion
// turned off each piece simply rests where it is drawn.

// One wave is 40 wide, so sliding by 40 loops without a seam.
const water = (y, opacity, seconds) =>
  `<path opacity="${opacity}" d="M-20 ${y}${"q10-4 20 0t20 0".repeat(6)}V62H-20Z" style="animation:flow ${seconds}s linear infinite"/>`;
const palm = (x, y, size, seconds) =>
  `<g transform="translate(${x} ${y}) scale(${size})" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M0 0Q4 18 0 36"/><path d="M0 0q-8-9-19-1M0 0q-11-2-16 10M0 0q8-9 19-1M0 0q11-2 16 10M0 0q-3-9-10-12M0 0q3-9 10-12" style="animation:sway ${seconds}s ease-in-out infinite alternate"/></g>`;
const birds = (y, seconds) =>
  `<g opacity=".6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" style="animation:fly ${seconds}s linear infinite">${[[44, y], [54, y + 5], [36, y + 6]]
    .map(([x, top], i) => `<g transform="translate(${x} ${top})"><path d="M-4 0q2.500-3 4 0q1.500-3 4 0" style="animation:flap ${0.7 + i / 10}s ease-in-out infinite alternate"/></g>`)
    .join("")}</g>`;
const lights = (spots) =>
  spots.map(([x, y], i) => `<path fill="var(--face)" d="M${x} ${y}h2v2.500h-2Z" style="animation:twinkle ${3 + (i % 3)}s ${-i * 1.3}s ease-in-out infinite alternate"/>`).join("");

const scenes = {
  // Goizha mountain above the city
  sulaymaniyah: `
<circle cx="112" cy="14" r="8" opacity=".3" style="animation:rise-sun 9s ease-in-out infinite alternate"/>
<path opacity=".22" d="M0 42Q18 30 34 32T62 14Q74 4 86 16T114 30Q136 28 160 40V60H0Z"/>
<path opacity=".3" d="M0 50Q26 38 52 42T106 38T160 48V60H0Z"/>
<path opacity=".65" d="M0 60V54H34V48H42V52H48V44H56V52H62V47H72V54H78V41H84V54H90V48H100V52H106V45H113V52H119V49H128V54H160V60Z"/>
${lights([[37, 51], [51, 47], [57, 55], [66, 51], [80, 45], [80, 51], [94, 52], [102, 55], [108, 49], [122, 53]])}`,

  // The Citadel on its mound
  erbil: `
<path opacity=".28" d="M0 60Q24 56 36 38H124Q136 56 160 60Z"/>
<path opacity=".5" fill-rule="evenodd" d="M36 38V25H44V22H53V25H60V20H68V38ZM41 29v4h3v-4ZM49 29v4h3v-4ZM59 27v4h3v-4ZM92 38V20H100V25H107V22H116V25H124V38ZM98 27v4h3v-4ZM108 29v4h3v-4ZM116 29v4h3v-4Z"/>
<path opacity=".8" d="M68 38V14H72V11H76V14H84V11H88V14H92V38H86V29A6 6 0 0 0 74 29V38Z"/>
<path opacity=".8" d="M79.300 1h1.400v14h-1.400Z"/><path opacity=".8" d="M80.500 1q4-2 7 0t7 0v6q-4 2-7 0t-7 0Z" style="transform-origin:80px 4px;animation:wave-flag 1.600s ease-in-out infinite alternate"/>`,

  // The dam between the mountains
  duhok: `
<path opacity=".22" d="M0 60V20Q16 4 32 14T60 40L72 60ZM160 60V14Q142 0 124 14T100 40L88 60Z"/>
<path opacity=".55" d="M44 26H116L108 50H52Z"/>
<path opacity=".5" fill="none" stroke="var(--face)" stroke-width="1.6" d="M47 32H113M49 38H111M51 44H109"/>
${water(50, 0.35, 7)}${water(54, 0.45, 5)}`,

  // The split dome of the Martyrs' Monument
  baghdad: `
<path opacity=".2" d="M0 60V46H12V38H24V46H34V34H42V48H118V36H128V44H138V32H148V46H160V60Z"/>
<path opacity=".8" d="M77 55V4C72 17 54 25 54 41C54 47 57 52 61 55Z"/>
<path opacity=".5" d="M84 55V12C89 23 106 29 106 43C106 48 103 52 99 55Z"/>
${water(55, 0.6, 8)}
${birds(10, 17)}`,

  // Palms and a boat on the Shatt al-Arab
  basra: `
<circle cx="88" cy="20" r="9" opacity=".25"/>
<g opacity=".7">${palm(56, 17, 1, 3.4)}</g><g opacity=".4">${palm(38, 27, 0.7, 2.7)}</g>
<path opacity=".8" d="M78 38Q80 48 90 49H112Q122 48 126 36Q118 45 102 45T78 38Z" style="transform-origin:102px 48px;animation:bob 3s ease-in-out infinite alternate"/>
${water(47, 0.3, 9)}${water(54, 0.4, 6)}`,

  // The Imam Ali shrine
  najaf: `
<path opacity=".8" d="M79 4h2v7h-2ZM66 34C59 26 67 18 80 10C93 18 101 26 94 34Z"/>
<path opacity=".6" d="M66 35H94V41H66Z"/>
<path opacity=".7" d="M46 60V20H44V17H46V12Q49 5 52 12V17H54V20H52V60ZM108 60V20H106V17H108V12Q111 5 114 12V17H116V20H114V60Z"/>
<path opacity=".4" fill-rule="evenodd" d="M0 60V50H36V42H124V50H160V60ZM74 60V52A6 6 0 0 1 86 52V60ZM58 60V53A4 4 0 0 1 66 53V60ZM94 60V53A4 4 0 0 1 102 53V60Z"/>
${birds(16, 21)}`,
};

export const scene = (id) =>
  `<svg viewBox="0 0 160 60" preserveAspectRatio="xMidYMax slice" fill="currentColor" aria-hidden="true">${scenes[id].replaceAll("\n", "")}</svg>`;

export const sceneMotion = `
@keyframes flow{to{transform:translateX(-40px)}}
@keyframes sway{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}
@keyframes bob{from{transform:translateY(1.5px) rotate(-3deg)}to{transform:translateY(-1.5px) rotate(3deg)}}
@keyframes fly{from{transform:translateX(-70px)}to{transform:translateX(130px)}}
@keyframes flap{to{transform:scaleY(.3)}}
@keyframes twinkle{from{opacity:.15}to{opacity:1}}
@keyframes rise-sun{from{transform:translateY(9px)}to{transform:translateY(-2px)}}
@keyframes wave-flag{from{transform:skewY(-9deg)}to{transform:skewY(9deg) scaleX(.92)}}`;
