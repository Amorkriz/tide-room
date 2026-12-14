// Original miniature illustrations. Each drawing uses a 96 × 96 canvas and
// self-contained paint so a hand can display the same card more than once.
const shadow = '<ellipse cx="48" cy="84" rx="31" ry="5" fill="#b37134" stroke="none" opacity=".23"/>'
const gleam = (x, y, size = 1) => `<path transform="translate(${x} ${y}) scale(${size})" d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10Z" stroke="#9d510e" stroke-width="1.6" fill="#ffd043"/>`
const waves = `
  <path d="M6 66q11 12 21 0 11 12 21 0 11 12 21 0 11 12 21 0l-3 11q-6 7-18 2-10 12-21 0-10 12-21 0-7 6-18-1Z" fill="#2ba2b5" stroke="#123749"/>
  <path d="M9 71q10 9 18 0 9 9 21 0 10 10 21 0 8 9 18 0" fill="none" stroke="#bff7f4" stroke-width="3"/>
  <path d="M28 77q11 5 19-1l-10 7ZM49 76q8 6 19 1l-10 6Z" stroke="none" fill="#136479"/>`
const oar = `
  <path d="M11 17q-3-3 2-8t8-2l3 6-1 5 36 37 11 3 20 20-12 12-20-20-3-11-37-36-5 1Z" fill="#a95429"/>
  <path d="m14 14 5-4 2 5-3 6-5 0ZM21 20l2-2 36 36-2 2ZM58 57l11 4 17 17-6 6Z" fill="#f6b354" stroke="none"/>
  <path d="m58 57 22 23M53 57l4-4M18 23l5-5" fill="none" stroke-width="1.7"/>
  <path d="m33 35 2-2 9 9-2 2ZM65 72l11-10 8 8-11 11Z" fill="#e7ebd7" stroke-width="1.5"/>
  <path d="m69 76 11-10" stroke="#ca4622" stroke-width="4"/>`

const drawings = {
  cash: `${shadow}
    <g transform="rotate(-16 46 44)">
      <path d="M8 21h76v45H8Z" fill="#336960"/>
      <path d="M9 60h74v5H9Z" fill="#e3d6ac" stroke="none"/>
      <path d="M8 16h76v44H8Z" fill="#67af8f"/>
      <path d="M13 28q6 0 7-7h52q0 6 7 7v20q-6 0-7 7H20q-1-6-7-7Z" fill="#d9e2b3" stroke="#285d4c" stroke-width="2"/>
      <g fill="#2d745c" stroke="none">
        <ellipse cx="46" cy="38" rx="14" ry="17"/>
        <circle cx="23" cy="38" r="5"/><circle cx="69" cy="38" r="5"/>
      </g>
      <path d="M51 31q-11-5-11 2t11 7q3 10-11 5M46 26v24" fill="none" stroke="#ffefb3" stroke-width="3.5"/>
    </g>
    <g transform="rotate(8 68 66)">
      <circle cx="68" cy="67" r="19" fill="#b25d17"/>
      <circle cx="67" cy="64" r="18" fill="#ffbf39"/>
      <circle cx="67" cy="64" r="13" stroke="#c3731f" stroke-width="2" fill="#ffda5f"/>
      <path d="M51 61q4-13 17-13" stroke="#fff2ab" stroke-width="3"/>
      <path d="m67 53 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z" fill="#cb741e" stroke-width="1.4" stroke="#974711"/>
    </g>${gleam(77,44,.75)}`,
  jewels: `${shadow}
    <g transform="rotate(8 48 50)">
      <path d="M9 40 26 19h44l17 21-39 44Z" fill="#ba183e" stroke-width="3.4"/>
      <path d="M10 40 26 20l6 20ZM32 40l16-20 16 20ZM64 40l6-20 16 20Z" fill="#ff5c63" stroke="none"/>
      <path d="M26 20h22L32 40Z" fill="#ffd5c4" stroke="none"/>
      <path d="m48 20 22 0-6 20Z" fill="#fb9982" stroke="none"/>
      <path d="M10 40h22l16 42Z" fill="#ef3855" stroke="none"/>
      <path d="M64 40h22L48 82Z" fill="#730f36" stroke="none"/>
      <path d="M9 40h78M26 19l6 21 16-21 16 21 6-21M32 40l16 43 16-43" stroke-width="2" stroke="#891635"/>
      <path d="m16 37 10-12M36 41l7 20M32 37l13-15" fill="none" stroke="#ffeed5" stroke-width="3.5"/>
    </g>${gleam(76,16)}${gleam(17,65,.72)}`,
  painting: `${shadow}
    <g transform="rotate(-6 48 48)">
      <path d="M7 18h82v64H7Z" fill="#985022"/>
      <path d="M5 14h82v64H5Z" fill="#e9a643"/>
      <path d="M7 75V16h78l-8 7H15Z" fill="#ffdb75" stroke="none"/>
      <path d="m6 15 10 10m60 0 10-10m0 62L76 67M6 77l10-10M11 20h70v52H11Z" fill="none" stroke="#904926" stroke-width="1.8"/>
      <path d="M16 25h60v42H16Z" fill="#82cad3"/>
      <circle cx="62" cy="37" r="7" fill="#ffdf7f" stroke="none"/>
      <path d="m17 50 15-8 11 9 10-5 12 3 10-7v23H17Z" fill="#428588" stroke="none"/>
      <path d="M17 54q11 3 24-1l34 2v10H17Z" fill="#195872" stroke="none"/>
      <path d="M49 54V29L32 52ZM52 36l8 17h-8Z" fill="#fff0c9" stroke-width="1.6"/>
      <path d="M30 55h32l-7 6H36Z" fill="#da552f" stroke-width="1.9"/>
      <path d="M20 59h8m13 4h18m4-4h8" fill="none" stroke="#b6ebdd" stroke-width="1.8"/>
    </g>${gleam(14,24,.69)}`,
  parasol: `${shadow}
    <g transform="rotate(17 48 45)">
      <path d="M48 7v68q0 13-10 10-7-2-5-10" fill="none" stroke-width="7"/>
      <path d="M47 7v68q0 12-9 9-6-2-5-9" fill="none" stroke="#e1a643" stroke-width="3.1"/>
      <path d="M6 49Q10 17 48 13q38 4 42 36-11-9-21 0-11-9-21 0-11-9-21 0-11-9-21 0Z" fill="#d43c2c"/>
      <path d="M27 49q0-25 21-36v36q-11-9-21 0ZM48 13q21 12 21 36 10-9 21 0-4-32-42-36Z" fill="#ffecc8" stroke-width="2"/>
      <path d="M13 35q8-13 23-17m-3 15q3-10 12-16" fill="none" stroke="#ffb275" stroke-width="3.5"/>
      <path d="M9 41q37-16 78 0" stroke-width="4" opacity=".25"/>
      <path d="M47 14q21 10 22 35" stroke-width="2"/>
      <path d="M37 13q10-8 22 0l-11 2Z" fill="#f3ad43" stroke-width="2"/>
    </g>`,
  medical: `${shadow}
    <g transform="rotate(6 48 50)">
      <path d="M32 34V20q0-8 8-8h16q8 0 8 8v14h-8V21H40v13Z" fill="#a96833"/>
      <rect x="8" y="27" width="80" height="55" rx="10" fill="#7f3223"/>
      <rect x="8" y="26" width="76" height="52" rx="8" fill="#c85532"/>
      <path d="M10 45V34q0-6 7-6h58q7 0 7 6v11Z" fill="#e97842" stroke="none"/>
      <path d="M10 45h73M13 76l7-6V33l-6-5m65 48-7-6V33l6-5" stroke-width="2"/>
      <path d="M14 37v-3q0-3 5-3h13" fill="none" stroke="#ffca78" stroke-width="3"/>
      <path d="M14 40h12v12H14Zm52 0h12v12H66Z" fill="#ffc452"/>
      <circle cx="46" cy="53" r="19" fill="#fff0cc"/>
      <path d="M41 39h10v9h9v10h-9v9H41v-9h-9V48h9Z" stroke="none" fill="#c03528"/>
    </g>`,
  flare: `
    <path d="m77 65-9-19 20-1-15-10 17-14-22 3 2-19-14 13L42 5l2 18-24-3 17 14-16 10 22 2-8 21 20-13Z" fill="#ffb038" stroke="#b73a1e"/>
    <path d="M13 87q45-15 43-54" fill="none" stroke="#be5924" stroke-width="10"/>
    <path d="M12 86q44-18 44-53" fill="none" stroke="#ffd787" stroke-width="6"/>
    <path d="M20 82q34-17 35-46" fill="none" stroke="#fffade" stroke-width="3.3"/>
    <circle cx="55" cy="34" r="16" fill="#ed3c23" stroke="#ca4822"/>
    <path d="m55 18 3 12 11 4-11 4-3 12-3-12-11-4 11-4Z" fill="#fff8dc" stroke="#ffd271"/>
    <path d="m24 60-7 5M21 35l-10 1m57 31 4 8m11-20 6 4M32 12l-7-4" fill="none" stroke-width="4" stroke="#da4822"/>
    ${gleam(16,51,.62)}${gleam(51,76,.77)}`,
  chum: `${shadow}
    <path d="M14 39q0-33 34-33t34 33" stroke-width="5"/>
    <path d="M14 39q0-33 34-33t34 33" stroke="#a2aaa0" stroke-width="2"/>
    <path d="M11 34q36-17 74 0L75 77q-22 14-54 0Z" fill="#b96734"/>
    <ellipse cx="48" cy="35" rx="37" ry="10" fill="#71402d"/>
    <path d="M37 43Q26 33 31 19q17-12 30 11l-4 11 12-13 1-10 7 6 10-1-5 12-11 2-4 8Z" fill="#63b4ac"/>
    <path d="M31 22q18-6 24 8l-9-1-1 13h-7Z" fill="#e1e8c7" stroke="none"/>
    <circle cx="40" cy="26" r="3.5" fill="#122b32" stroke="#fff6cc" stroke-width="2"/>
    <path d="M33 33q7 1 7 3m10-15q-5 9 4 14m6-4 6 5m3-6 6 3" stroke-width="1.9"/>
    <path d="M12 37q34 15 72 0l-9 40q-22 14-54 0Z" fill="#b96531"/>
    <path d="m21 43 9 2 6 36-6-2Zm17 5 12 1v34l-10-1Z" fill="#edaa53" stroke="none"/>
    <path d="m31 45 5 37m14-34v34m17-38-5 38" stroke-width="1.8"/>
    <path d="M10 34q36 14 76 0l-1 8q-37 14-74 0ZM18 66q30 14 60 0l-2 8q-26 14-56 0Z" fill="#95a8a5"/>
    <path d="m36 42 2 17q4 4 6-1l1-12q1 8 5 6l3-10Z" fill="#be3931" stroke-width="1.8"/>
    <path d="M23 42l7 2m-4 29 14 3" stroke="#eaeecd" stroke-width="2"/>
  `,
  power: `
    <circle cx="48" cy="48" r="34" fill="#17566b" stroke="#0a394d"/>
    <circle cx="48" cy="48" r="29" stroke="#6ebeb2" stroke-width="1.6" stroke-dasharray="3 5"/>
    <path d="M49 6h24L56 37h22L33 92l6-34H18Z" fill="#d75c1f" stroke-width="3"/>
    <path d="M49 6h24L51 36h22L35 83l9-34H24Z" fill="#ffc536"/>
    <path d="M50 10h14L30 45Z" fill="#fff199" stroke="none"/>
    <path d="m39 48 7-3 9 2-7 16Z" fill="#ffe979" stroke="none"/>
    ${gleam(18,24,.78)}${gleam(75,72,.8)}`,
  oars: `<g transform="translate(96 0) scale(-1 1)">${oar}</g>${oar}`,
  fight: `
    <path d="m15 46-11-15 18-1-5-20 19 11L50 4l6 16 22-9-4 21 16 2-12 15 11 18-23-3 5 21-22-15-20 18 1-22-24 4Z" fill="#ffbb39" stroke="#bd3920" stroke-width="3.5"/>
    <path d="m18 32 13 4 1-13 13 10 9-13 3 13 18-7-13 19 15 11-16 1 5 12-25-4-20 6 6-14-14-2 15-8Z" fill="#fff2ac" stroke="none"/>
    <g transform="rotate(-16 48 50)">
      <path d="M31 68q-8-12-10-25-1-6 5-9 5-2 8 4v-7q2-8 9-4 1-9 10-6l4 6q4-6 11-2l2 17 4 8-15 21-24 1Z" fill="#dc7c3f" stroke-width="3"/>
      <path d="m33 36 2 11q5 8 12-1m-4-19 4 19q5 5 11-1m-2-18 3 17m-36 4q4 8 12 0" fill="#f0a957"/>
      <path d="M69 43q-1-6-8-3l-13 7q-5 8 9 7l-6 8-13 4 20 5q13-7 16-21Z" fill="#f4ac65"/>
      <path d="M36 75v-9l27-4v12Z" fill="#624330"/>
      <path d="M30 71h36v16H30Z" fill="#b9311d"/>
      <path d="M34 76h27m-22-43v4m11-10v5m13-1v3" stroke="#ffd397" stroke-width="4"/>
    </g>`,
  gull: `
    <circle cx="48" cy="48" r="31" fill="#f3ae49" stroke="#d97d2a" stroke-width="1.6"/>
    <path d="M17 49h62M21 62h54M34 74h28" stroke="#ffda83" stroke-width="4"/>
    <path d="M9 61q21-4 29-14L21 33l-15-3q16-7 27-3l16 9Q66 11 91 14L73 27 61 44q8-1 12 5l12 3-13 4Q55 69 38 60l-20 9 3-6Z" fill="#fff8de" stroke="#163749" stroke-width="3"/>
    <path d="m17 61 26-11q12-4 18-6L73 27l-6 18-9 6q-3 8-18 5Z" fill="#a3c2c1" stroke="none"/>
    <path d="M55 33q14-19 35-19L75 25l-12 4 6-6ZM7 30q14-5 25-3l-6 2 6 5-12-3Z" fill="#163749" stroke="#163749" stroke-width="2"/>
    <circle cx="66" cy="49" r="1.9" fill="#183b46" stroke="none"/>
    <path d="m72 48 16 4-17 4Z" fill="#ef8729" stroke-width="1.8"/>
    <path d="m5 75 13-2m50-2h20M32 83h14m10 0h9" stroke="#2a8692" stroke-width="3.2"/>
  `,
  overboard: `
    <path d="M29 67q10-9 11-18L26 27q-2-6 5-5l9 7-4-17q3-7 8-2l5 16 2-19q6-5 8 1l-1 20 7-14q7-3 7 3L65 39q-6 15-8 30Z" fill="#efaf63" stroke-width="3"/>
    <path d="m32 26 12 8-3-18m12 8 2-13m8 22 6-15" stroke="#ffe293" stroke-width="3"/>
    <path d="M41 30q13 9 10 14m12-12-6 12-10 11" stroke-width="2"/>
    <path d="M7 43q12 0 17 14Q9 56 7 43Zm8-15q9 4 8 11-8-2-8-11Zm74 7Q70 43 67 57q17-3 22-22ZM80 28q-7 2-7 9 8-4 7-9Z" fill="#69c4c8" stroke="#155073"/>
    <path d="M10 57q17 13 26-2 12 10 22-1 7 11 27 3l-9 17H20Z" fill="#5fc8c4" stroke="#124460"/>
    ${waves}`,
  thirst: `
    <g stroke="#bf5122" stroke-width="4">
      <path d="M59 7v9m0 38v9M30 35h9m40 0h10M39 15l6 6m28 28 7 7M39 56l6-7m28-28 7-7"/>
      <circle cx="59" cy="35" r="15" fill="#ffc038" stroke-width="2.5"/>
    </g>
    <path d="M35 23C29 37 12 49 12 63a24 24 0 1 0 48 0c0-15-18-29-25-40Z" fill="#37a5be" stroke="#103855" stroke-width="3.4"/>
    <path d="M35 32Q18 53 18 62q2 17 23 15-15-7-6-45" fill="#8bdfdb" stroke="none"/>
    <path d="M30 45q-8 11-8 17" stroke="#ffffe5" stroke-width="4"/>
    <path d="M72 61q12 13 12 17a10 10 0 0 1-20 0q0-4 8-17Z" fill="#57b8c3" stroke="#124765"/>
  `,
  heart: `
    <path d="M48 87Q8 62 8 34C8 8 35 4 48 25 64 4 89 10 89 34q0 23-41 53Z" fill="#a51d2c" stroke="#741720" stroke-width="3.7"/>
    <path d="M48 78Q13 51 13 33C13 10 37 8 48 30 66 8 82 14 82 34q0 19-34 44Z" fill="#e44133" stroke="none"/>
    <path d="M18 32q6-20 24-7l6 14 13-15Q49 46 35 54Z" fill="#fa6742" stroke="none"/>
    <path d="M18 34q3-14 15-13M19 41l2 3" fill="none" stroke="#ffdfa6" stroke-width="5"/>
    ${gleam(80,21,.8)}`,
  hate: `
    <path d="M39 86Q7 61 7 33C7 10 30 5 42 24L29 46l14 4-13 10Z" fill="#503653" stroke="#221936" stroke-width="3.5"/>
    <path d="M47 87l-7-22 16-19-11-3 13-24Q79 3 89 28q8 25-42 59Z" fill="#302c45" stroke="#221936" stroke-width="3.5"/>
    <path d="M13 36q5-24 23-16l-8 23 8 5-14 1Zm42 0 10-15q13-5 18 9Z" fill="#765279" stroke="none"/>
    <path d="M19 31q3-9 11-9" fill="none" stroke="#d1adab" stroke-width="4"/>
    <path d="m53 8-16 36 12 4-14 12 4 14-1-12 21-18-13-4 13-32Z" fill="#fc8d33" stroke="#c83d24" stroke-width="1.5"/>`,
  boat: `
    <path d="M6 41Q16 30 47 30t43 11L73 72H24Z" fill="#854125" stroke-width="3.4"/>
    <path d="M11 40q34 22 73 0L75 61H23Z" stroke="none" fill="#e1984b"/>
    <path d="M23 36h11l-4 10-11-2Zm34 0h10l10 8-12 4Z" fill="#e09b50" stroke-width="2"/>
    <path d="M5 40q46 17 86 0L73 71H23Z" fill="#bc622b" stroke-width="3"/>
    <path d="M9 43q41 18 78 0M16 55q28 13 64 0" stroke="#f5b454" stroke-width="4"/>
    <path d="M14 51q31 14 68 0M22 63q29 12 52 0" stroke-width="2"/>
    <path d="m25 47 7 2 5 19h-6ZM65 49l7-2-4 20h-7Z" fill="#795234" stroke-width="2"/>
    <g transform="rotate(-34 46 47)"><path d="M8 45h74l2 4H36L14 55H8Z" fill="#fbb75c"/></g>
    ${waves}`,
  water: `${shadow}
    <g transform="rotate(11 48 47)">
      <path d="M37 6h22l-2 15H39Z" fill="#cb8642"/>
      <path d="M38 11h8m3-2h4" stroke="#7a3c20" stroke-width="2"/>
      <path d="M36 20h24v10q13 6 13 20v26q0 10-11 10H34q-11 0-11-10V50q0-14 13-20Z" fill="#d2f7ea" stroke="#173b4e" stroke-width="3.3"/>
      <path d="M27 44q10-5 20 0t22 0v32q0 6-7 6H34q-7 0-7-6Z" fill="#1e87b8" stroke="none"/>
      <path d="M27 45q8-6 21-1 12 5 21 0-9 8-16 20t-24 8Z" fill="#55c9dd" stroke="none"/>
      <path d="M28 45q9-6 19-1t21 0" fill="none" stroke="#a0fcf3" stroke-width="3.5"/>
      <path d="M36 17h24q4 0 4 4t-4 4H36q-4 0-4-4t4-4Z" fill="#7ab6bd" stroke="#224552"/>
      <path d="M39 20h11M42 29v4Q32 38 32 50v13m0 7v4" stroke-width="4.2" stroke="#ffffef"/>
      <g fill="#acf8f4" stroke="none"><circle cx="55" cy="67" r="4"/><circle cx="61" cy="57" r="2.5"/><circle cx="46" cy="73" r="2"/></g>
    </g>${gleam(76,32,.7)}`,
  star: `
    <path d="m48 7 12 27 30 3-22 20 6 30-26-16-27 16 6-30L6 37l30-3Z" fill="#ee9227" stroke="#753713" stroke-width="3.6"/>
    <path d="M48 11v39L36 36Zm0 39 13-14 25 3ZM48 50l19 8 5 24ZM48 50v19L24 82ZM48 50 29 56 11 39Z" fill="#ffdf77" stroke="none"/>
    <path d="m16 40 21-2 9-18" stroke="#fff3bf" stroke-width="3.3"/> `
}

export function picture(kind) {
  const shapes = typeof kind === 'string' && Object.hasOwn(drawings, kind) ? drawings[kind] : drawings.star
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" aria-hidden="true" focusable="false" fill="none" stroke="#472f24" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">${shapes}</svg>`
}
