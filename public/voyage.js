// Small, original stage illustrations. Only the moving parts are articulated.
const sea = `
  <g stroke="#8cd6d5" stroke-width="1.6" fill="none">
    <path opacity=".48" d="M18 39h52m98 0h27m6 0h17M42 34h34m101 0h13"/>
    <path class="swell" d="M31 48h15q6 0 10-3 5 3 10 3h12m81 0h21q6 0 10-3 5 3 10 3h7M52 55h41m41 0h31m5 0h10"/>
    <path stroke="#d7f3e4" d="M64 49h104m-87 3h19m12 0h27"/>
  </g>`

const row = `
  <circle cx="138" cy="26" r="20" fill="#ffa65e"/>
  <path d="M121 16h34m-37 5h40m-40 6h40" stroke="#ffcd7c" stroke-width="2"/>
  <path d="M66 16q6 0 9 4 1-5 8-7M86 10q4 0 6 3 1-4 6-5" stroke="#f9e3ae" stroke-width="1.6" fill="none"/>
  <g class="skiff" stroke="#482f23" stroke-width="1.7">
    <path d="M75 25Q112 19 168 22l-4 12-78 1Z" fill="#84432d"/>
    <path d="M86 24l5 5 61-2 5-5m-48 1 2 7m22-8 3 7" fill="none" stroke="#ffc67b" stroke-width="3"/>
    <path d="M71 24q43 9 100-4-6 15-22 27H88Q77 40 71 24Z" fill="#cd6439"/>
    <path d="M77 32q42 9 87-2m-84 8q36 8 78-1" fill="none" stroke="#7d3727"/>
    <path d="M70 24q45 8 101-4l-2 6Q120 39 72 29Z" fill="#ffcc79"/>
    <path d="M87 45q41 2 68-4l-6 6H88Z" fill="#864128"/>
    <path d="M154 26q-12 18-22 18" stroke="#ffe4af" stroke-width="2" fill="none"/>
    <g class="paddle">
      <path d="M131 17l-38 24 2 3 38-23q2-3-2-4Z" fill="#f0ae57"/>
      <path d="M101 37l-6 1-17 8q-1 4 5 8l17-12Z" fill="#ffcf85"/>
      <path d="M82 48l16-8" stroke="#bb642f"/>
    </g>
    <circle cx="113" cy="31" r="2.7" fill="#ffdb9a"/>
  </g>
  <path class="foam" d="M79 50q-8-5-12-4m8-2-4-6m9 6-1-8M61 51h35" stroke="#ebfff5" stroke-width="2" fill="none"/>`

const navigate = `
  <g stroke="#fed289" fill="none">
    <path d="M51 26h29m-16-5h23m65 0h26m-15 5h26" opacity=".55"/>
    <circle cx="120" cy="28" r="24" fill="#a86739" stroke-width="2"/>
    <circle cx="120" cy="28" r="20" fill="#0d3846"/>
    <circle cx="120" cy="28" r="17" stroke-dasharray="1 3.45" stroke-width="3"/>
    <path d="M120 7v8m0 26v8m-21-21h8m26 0h8" stroke-width="2"/>
  </g>
  <g class="needle">
    <path d="M120 9l5 19-5 19-5-19Z" fill="#ffe9b9"/>
    <path d="M120 9l5 19h-10Z" fill="#f3754f"/>
    <circle cx="120" cy="28" r="3" fill="#ffce78" stroke="#8f4329"/>
  </g>`

const over = `
  <path class="spray" d="M76 22q9 2 14 11m-1-22 6 11m70-8-9 9m17 7-15 6M103 14l-2-8m47 7 3-7" stroke="#a4ede2" stroke-width="3" fill="none"/>
  <g class="buoy" fill="none">
    <circle cx="120" cy="31" r="26" stroke="#eac57c" stroke-width="2"/>
    <circle cx="120" cy="31" r="18" stroke="#733420" stroke-width="14"/>
    <circle cx="120" cy="31" r="18" stroke="#fff0bf" stroke-width="11"/>
    <circle cx="120" cy="31" r="18" stroke="#f07148" stroke-linecap="butt" stroke-width="11" stroke-dasharray="12 16.275" stroke-dashoffset="6"/>
  </g>
  <path d="M80 49q12 0 18-4 10 6 20 0 11 6 20 0 9 5 22 4v10H80Z" fill="#398489"/>`

const end = `
  <circle cx="104" cy="29" r="23" fill="#ffb656"/>
  <path d="M82 22h44m-45 6h46m-46 6h46" stroke="#ffe3a1" stroke-width="2"/>
  <path d="M66 47q13-12 35-9 17-13 36-4 20 0 35 13Z" fill="#103745" stroke="#e4bb7f"/>
  <g stroke="#472f28" stroke-width="1.5">
    <path d="M122 13h12l4 27h-20Z" fill="#fff0cf"/>
    <path d="M120 24l15-6 1 7-17 7Z" fill="#e8673c"/>
    <path d="M120 15h16v4h-16Zm8-13-8 6h16Z" fill="#be5334"/>
    <path d="M123 8h10v7h-10Z" fill="#fff9ad"/>
  </g>
  <path class="beacon" d="M130 10l72-9v23l-72-11Z" fill="#ffde80" opacity=".52"/>
  <path d="M61 22q5-1 9 3 2-5 8-5m-4-9q5 0 8 4 1-5 8-6M155 30q4-1 7 2 2-4 7-4" stroke="#ffedbf" stroke-width="1.8" fill="none"/>`

export function vignette(phase) {
  const art = { row, navigate, over, end }[phase]
  if (!art) return ''
  return `<svg class="voyage scene-${phase}" aria-hidden="true" focusable="false" viewBox="0 0 240 60" stroke-linejoin="round" stroke-linecap="round">
    ${phase === 'navigate' ? sea + art : art + sea}</svg>`
}
