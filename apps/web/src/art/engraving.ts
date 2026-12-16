export const ink = '#241f21', gold = '#e4bb76', paper = '#f4ddb3', wash = 'url(#wash)', hatch = 'url(#h)';
export const path = (d:string, fill = 'none', width = 1.3, stroke = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
export const oval = (x:number,y:number,rx:number,ry=rx,fill=wash,stroke=ink) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}"/>`;
export const repeat = (n:number, draw:(i:number)=>string) => Array.from({length:n},(_,i)=>draw(i)).join('');
export const group = (transform:string, art:string) => '<g transform="'+transform+'">'+art+'</g>';
export function wheel(x:number,y:number,r:number,n=12) {
  return group('translate('+x+' '+y+') scale('+r/20+')', oval(0,0,18,18,gold)+oval(0,0,14,14,ink)+
    repeat(n,i=>group('rotate('+360*i/n+')',path('M-2 -15L0 -23L2 -15 M0 -14V0',gold,1,gold)))+oval(0,0,6,6,gold));
}
export function print(art:string, index:number, wide=false) {
  const color = ['#803939','#335550','#76412a','#33465a','#624059','#4d5837','#784d25'][index%7];
  const star = path('M0 -9L2 -2L8 0L2 2L0 9L-2 2L-8 0L-2 -2Z',gold,0.6,ink);
  const frond = repeat(12,i=>group('rotate('+(-64+i*6)+' 100 100) translate(100 185)',
    path('M0 0Q3 -12 12 -12Q9 -2 0 0 M0 0Q3 -7 11 -11',i%2?gold:hatch,0.7,gold)));
  const rays = repeat(72,i=>group('rotate('+i*5+' 100 100)',path('M100 17V'+(i%3?24:32)+' M101 36L105 90','none',0.48,gold)));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${wide?'-80 0 360 200':'0 0 200 200'}" width="${wide?1080:600}" height="600" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <radialGradient id="ground" cx="45%" cy="36%"><stop stop-color="${color}"/><stop offset="1" stop-color="#15171b"/></radialGradient>
      <linearGradient id="wash" x2="85%" y2="55%"><stop stop-color="${paper}"/><stop offset=".32" stop-color="${gold}"/><stop offset=".69" stop-color="${color}"/><stop offset="1" stop-color="${ink}"/></linearGradient>
      <pattern id="h" width="3" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 0V4 M1 0V2" stroke="#241c18" stroke-width=".65"/></pattern>
      <pattern id="grain" width="37" height="41" patternUnits="userSpaceOnUse">${repeat(70,i=>oval((i*71)%37,(i*i*13)%41,.26,.54,i%2?gold:ink,'none'))}</pattern>
    </defs>
    <path fill="url(#ground)" d="M-80 0H280V200H-80Z"/>
    ${wide?repeat(2,i=>group(i?'translate(200) scale(-1 1)':'',wheel(-42,100,59,24)+wheel(-42,100,32,8)+path('M-80 20H-20L45 100L-20 180H-80','none',2,gold))):''}
    ${oval(100,100,94,94,'none',gold)+oval(100,100,90,90,'none',gold)}
    <g opacity=".44">${rays}</g>
    ${oval(100,100,67,67,'none',gold)+frond+group('translate(200) scale(-1 1)',frond)}
    ${group('translate(100 12)',star)+group('translate(100 188)',star)}
    ${art}
    <path fill="url(#grain)" opacity=".36" d="M-80 0H280V200H-80Z"/>
  </svg>`;
}
