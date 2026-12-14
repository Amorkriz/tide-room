// Six independent samples arranged in a 3 × 2 grid, without gameplay effects.
const labels = ['罗盘','水壶','救生圈','海图','风灯','望远镜']
export function illustration(label) {
  const index = labels.indexOf(label)
  return index === -1 ? '' : `<span class="supply tile tile${index}" aria-hidden="true"></span>`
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
