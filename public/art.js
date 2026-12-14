// Original vector drawings. These are sample images with no assigned game effects.
const art={
  '罗盘': '<circle cx="40" cy="10" r="6" fill="none"/><circle cx="40" cy="43" r="30" fill="#c88d49"/><circle cx="40" cy="43" r="25" fill="#faebca"/><path d="M40 21v44M18 43h44M25 28l30 30m0-30L25 58" opacity=".42"/><path fill="#bf5544" d="M54 24 34 40l12 6Z"/><path fill="#23747b" d="M34 40 26 62l20-16Z"/><circle cx="40" cy="43" r="3" fill="#e8c17e"/>',
  '水壶': '<g transform="rotate(15 40 40)"><path d="M32 7h16v13H32z" fill="#e5ab68"/><path d="M29 14v8Q11 29 14 56q1 15 26 15t26-15q3-27-15-34v-8Z" fill="#599d97"/><path d="M17 35h46l3 19H14Z" fill="#ddd3ac"/><path d="M39 33q-15 20 0 22 15-2 0-22Z" fill="#387790"/><path fill="none" stroke="#dfe7bf" d="M22 32l5-4m-5 31 5 3"/></g>',
  '救生圈':'<circle cx="40" cy="40" r="35" fill="none"/><circle cx="40" cy="40" r="22" stroke-width="19" fill="none"/><circle cx="40" cy="40" r="22" stroke="#fff1c9" stroke-width="15" fill="none"/><circle cx="40" cy="40" r="22" stroke="#c45542" stroke-width="15" stroke-linecap="butt" stroke-dasharray="17.28 17.28" stroke-dashoffset="8.64" fill="none"/>',
  '海图':'<g transform="rotate(-13 40 40)"><path fill="#efd397" d="m10 12 20 5 21-5 19 5v51l-20-5-20 5-20-5Z"/><path d="m30 17 0 51m21-56-1 51" opacity=".4"/><path fill="#7caa92" d="m11 33 12-4 6 9-9 14-9-2zm58 4-11 5-7-10 6-10 12 4Z"/><path stroke="#af493a" stroke-dasharray="3 5" fill="none" d="M18 48Q46 15 48 48T62 52"/><path d="m56 49 9 9m0-9-9 9" stroke="#af493a" stroke-width="4"/></g>',
  '风灯':'<path d="M27 24Q12-12 40 15 68-12 53 24" fill="none"/><path d="M27 23Q-2 68 40 68T53 23Z" fill="#e6b75e"/><path stroke="#c87731" fill="#ffefa0" d="M40 28Q19 56 40 59q18-4 0-31Z"/><path d="M19 26h42L46 15H34Zm6 33h30l7 11H18Z" fill="#4e7474"/><path d="M26 26l27 33m1-33L27 59" fill="none"/>',
  '望远镜':'<g transform="rotate(-32 40 40)"><rect x="6" y="34" width="45" height="12" rx="3" fill="#bc6c3e"/><path d="M17 31h26v18H17z" fill="#efcf81"/><path d="M32 29h16v22H32z" fill="#ba874c"/><path d="M43 27h24v26H43z" fill="#6c968c"/><path d="M62 24h7v32h-7zM5 31h5v18H5Z" fill="#f7c578"/><path d="M45 31h14" stroke="#efdb9f"/></g>'
}
export function illustration(label) {
  const picture=Object.hasOwn(art,label)?art[label]:'<path d="m40 10 8 21 22 9-22 8-8 21-8-21-22-8 22-9Z" fill="#e0a754"/>'
  return '<svg viewBox="0 0 80 80" fill="none" aria-hidden="true" stroke="#243e48" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">'+picture+'</svg>'
}

export const skiff = `<svg class="skiff" viewBox="0 0 350 105" aria-hidden="true" fill="none" stroke="#f9d399" stroke-linecap="round" stroke-linejoin="round">
  <g stroke-width="1.5" opacity=".65">
    <path d="M6 77q16-6 32 0t32 0m188 6q15-5 30 0t32 0m-241 7q17-5 34 0t36 0 36 0 36 0 36 0M9 91h38m138 7h25M84 81h18m125-1h27"/>
    <path d="M20 32q10-4 21 0t21 0M282 24h32M37 46h14m247 17h40" />
  </g>
  <path d="M52 31q100 19 247 0l-37 40q-96 12-177 0Z" stroke-width="3" fill="#113e46"/>
  <path d="M57 33q115-22 238 0M67 46q89 18 218-2M79 59q88 14 189 0m-170-33 9 10m19-12 5 13m43-15v16m40-15-5 14m43-10-9 8" stroke-width="2"/>
  <path d="M187 17 103 71M102 65l-19 7 4 8 20-7Z" stroke-width="4" fill="#ffcc7a"/>
  <path d="M203 54q9 10 17 0t17 0 17 0" stroke-width="2"/>
</svg>`
