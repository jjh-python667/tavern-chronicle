// Copperplate miniatures for offline or damaged image packs. No external resources.
const features: Record<string, string> = {
  victor: 'M76 136Q91 107 104 135Q113 144 126 131Q119 151 99 138Q83 150 76 136',
  clara: 'M48 115Q18 25 91 22Q178 15 154 121L140 111L128 57Q80 95 56 69ZM52 127l6 10-6 15-6-15ZM148 127l6 10-6 15-6-15Z',
  heinrich: 'M47 61Q77 24 115 33L143 58Q106 12 66 40ZM57 98a18 16 0 1 0 36 0a18 16 0 1 0-36 0M93 97h14M107 98a18 16 0 1 0 36 0a18 16 0 1 0-36 0',
  oliver: 'M52 105Q98 165 148 105Q148 177 97 174Q50 161 52 105M82 142Q99 135 117 142Q94 151 82 142',
  margaret: 'M46 99Q32 1 99 34Q166 15 155 90Q145 48 99 48Q73 82 46 99M46 98q-24 30 0 52l-14 37 28-8-2-55Z',
  'chen-guodong': 'M53 77L27 42L92 21L173 48L143 78ZM49 74Q98 55 149 74Q109 99 49 74M99 36l10 13-10 10-10-10Z',
  'zhou-wan': 'M47 143Q5 31 76 24Q160 3 159 80L172 154L145 145L137 64L120 82L119 61L61 85ZM107 167h68v39h-68ZM125 186a16 16 0 1 0 32 0a16 16 0 1 0-32 0',
  'xu-ming': 'M51 90l41 2v22H58ZM92 96h16M108 92l41-2-7 24h-34ZM58 63Q108 9 154 67L120 51L89 69Z'
};

function engraving(name: string) {
  if (name.startsWith('poster-')) {
    const station = name.endsWith('four');
    const motif = station
      ? '<path d="M0 22L165 49H317V8M53 0V99L172 69L248 119M192 62L303 119M99 119L165 62M5 80L151 57M224 51V80M268 44V96"/><text x="61" y="55" font-size="23">04</text>'
      : '<path d="M25 119L122 63H198L295 119ZM110 0V64Q160 10 210 64V0M136 0V24H184V0"/><ellipse cx="160" cy="89" rx="43" ry="12"/><text x="137" y="55" font-size="20">XIII</text>';
    const lights = Array.from({length: 6}, (_,i) =>
      '<g transform="translate(' + (i*52+29) + ' 0)"><path d="M0 94V48M-7 76H7"/><circle cy="41" r="4" fill="url(#light)"/></g>').join('');
    return '<g transform="scale(1 1.45)" id="scene">' + motif + lights +
      '</g><use href="#scene" transform="translate(0 188) scale(1 -.55)" opacity=".38"/>';
  }
  return '<circle cx="100" cy="105" r="84" fill="none"/><path d="M2 208Q12 168 71 153L100 190L130 153Q193 166 205 208M71 155L56 173L91 201M130 155L144 173L108 201"/>' +
    '<path fill="url(#light)" d="M52 76Q63 16 111 36Q155 45 147 109Q138 152 102 164Q52 149 52 76Z"/>' +
    '<path fill="#201a19" d="M49 91Q43 30 91 27Q154 23 154 82L130 57Q112 70 66 64ZM60 91Q74 77 92 91L74 87ZM108 91Q125 77 140 91L120 87ZM65 100Q76 91 86 101ZM114 101Q123 91 135 100ZM99 95L90 121L104 124M82 136Q100 131 118 136L99 140Z"/>' +
    '<path fill="#26191b" fill-rule="evenodd" d="' + features[name.slice(4)] + '"/>';
}

export function vectorArt(slot: string) {
  const poster = slot.startsWith('poster');
  const tone = /four|chen|zhou|xu/.test(slot) ? '#b6ded7' : '#e4b66c';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (poster ? '320 180' : '200 200') + '">' +
    '<defs><radialGradient id="light" cx=".3" cy=".3" r=".75"><stop stop-color="' + tone + '"/><stop offset="1" stop-color="#261a1b"/></radialGradient>' +
    '<pattern id="h" width="4" height="4" patternUnits="userSpaceOnUse"><path stroke="#0c1419" stroke-width=".6" d="M0 4L4 0"/></pattern></defs>' +
    '<rect width="100%" height="100%" fill="#12191d"/><g stroke="' + tone + '" fill="#192126" stroke-width=".95">' +
    engraving(slot) + '</g><rect width="100%" height="100%" fill="url(#h)"/></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
