import { group, hatch, ink, gold, oval, paper, path, print, repeat, wash, wheel } from './engraving';
// Hair profile, coat, accessory, ink. Each sitting has its own combination.
const sittings = [
 'long silk pin 1','wave mail plume 3','long silk plume 0','bob coat glass 4','short coat tie 3','crop coat beard 2',
 'wave coat pin 1','crop mail beard 3','long silk star 4','wave hood tie 5','bob mail star 6','short coat glass 2',
 'bob silk pin 0','crop coat cap 1','short mail star 6','long hood plume 5','wave silk beard 3','long mail pin 4',
 'short hood cap 3','bob coat tie 1','wave coat glass 4','crop coat glass 3',
 'crop coat glass 6','long coat glass 1','crop silk beard 2','bob silk flower 0','short coat beard 1',
 'wave coat cap 3','metal mail star 6','long hood plume 0','bob coat cap 2','metal coat glass 5','short hood beard 3',
 'wave coat tie 1','crop coat cap 0','bob silk flower 4','long silk beard 3','metal hood pin 5','short coat glass 6',
 'wave mail beard 2','short coat pin 3','crop hood beard 6','long coat cap 0'
];
const hair:Record<string,string> = {
 long:'M52 160Q66 116 56 77C48 16 143 13 145 68Q143 116 162 154L101 167Z',
 bob:'M55 116Q42 41 87 32Q147 13 151 110L131 128L123 67L71 65L72 126Z',
 crop:'M66 81Q53 47 81 41L80 34Q135 26 139 82Z',
 short:'M57 90L48 60L64 62L58 39L83 44L101 26L114 39Q145 32 143 88Z',
 wave:'M55 121Q38 113 56 90Q34 69 58 53Q55 28 80 35Q107 12 124 36Q150 30 144 61Q166 76 142 90Q163 121 141 127Z',
 metal:'M49 101L61 54L101 26L140 53L151 101L103 136Z'
};
export default function portrait(i:number) {
  const [cut, coat, accessory, tone] = sittings[i].split(' ');
  const chin = 116 + i%4*3, tilt = i%5-2;
  const face = 'M66 71C66 28 137 28 135 77L129 99Q123 '+chin+' 99 '+chin+'Q76 117 69 95Z';
  const bust = 'M27 153Q34 134 79 119L84 98H118L123 119Q165 131 173 153Q108 208 27 153Z';
  const eye = group('rotate('+[-12,6,1,11,-3][i%5]+' 83 81)',
    path('M71 74Q80 '+(67+i%6)+' 94 75L81 72Z',ink,.9)+
    path('M73 80Q83 '+(70+i%4)+' 93 81Q82 87 73 80',paper,1.2)+oval(82+i%4,80,3,3.6,ink)+oval(82,79,1,1,paper)+
    path('M74 84Q81 89 89 85 M72 79L69 77','none',.65));
  const profile = [1,2,5,6,9,12,15,17,19,23,25,26,29,32,35,38,42].includes(i);
  const faceSide = path('M68 64Q75 33 113 40Q143 48 128 94L101 110Q94 122 74 116L71 105L67 101L70 96L60 93L69 76Z',paper)+
    path('M86 57L124 68L101 107L75 116L94 97L90 87Z',hatch,0)+
    path('M63 71Q59 38 99 32Q140 26 144 86L115 113L102 90L103 69L93 53Q81 64 63 71',ink)+
    repeat(13,n=>path('M'+(66+n*2)+' 62Q104 '+(10+n*3)+' 138 '+(65+n*2),'none',.55,gold))+
    oval(108,83,5,10)+path('M103 83Q113 73 108 87M68 93L74 92M68 101L82 100L72 104',ink,.9)+
    group('translate(-3 -4)',eye)+
    (cut==='long' ? oval(115,44,23,21,ink)+wheel(122,49,9)+path('M111 91L113 110L117 103Z',gold) : '');
  const lips = ['M88 102Q100 108 112 101Q99 113 88 102','M88 104Q99 100 110 103','M89 102L99 101L112 103L99 106Z'][i%3];
  const lapel = coat==='mail'?'M29 151L40 125L80 116L100 166L57 145L70 169Z':
    coat==='silk'?'M43 133L76 113L110 156L91 180L65 136L54 169Z':'M34 153L56 124L77 112L99 170L58 143L68 165Z';
  const side = path(lapel,wash)+path(lapel,hatch,.6)+path('M45 152L63 131L93 163','none',1,gold);
  const ornaments: Record<string,string> = {
    cap:path('M56 61L43 37L97 25L154 38L141 59L76 67Z',wash)+path('M57 58Q126 51 144 57Q118 70 57 61',ink)+wheel(100,45,9),
    glass:oval(83,82,13,11,'none')+oval(117,82,13,11,'none')+path('M96 81H104M130 81L139 72M70 81L62 75'),
    beard:path('M67 87Q79 111 99 100Q118 106 132 88Q129 131 102 143Q69 128 67 87Z',ink)+repeat(10,k=>path('M'+(78+k*5)+' 109l4 '+(9+Math.sin(k/3)*14),'none',.65,gold)),
    plume:path('M127 71Q126 37 161 21Q157 37 146 44L155 42Q146 63 127 71',gold)+path('M131 66L159 25'),
    flower:repeat(8,j=>group('rotate('+j*45+' 137 62)',oval(137,53,5,10,wash)))+oval(137,62,6,6,gold),
    pin:wheel(131,68,10,7)+path('M132 78L139 110L143 77',gold),
    tie:path('M78 124L100 134L121 124L118 146L100 138L82 146Z',ink),
    star:wheel(99,47,15,7)
  };
  const front = oval(68,87,6,11)+oval(133,87,6,11)+path(face,paper)+
    path('M104 62L132 64L128 99L111 116L97 116L114 100L105 89Z',hatch,0)+
    path('M61 78Q56 33 104 34Q149 34 137 84L124 63L121 73L106 51Q93 70 64 72Z',ink)+
    repeat(11,k=>path('M'+(60+k)+' 68q'+(18+k*2)+' -8 37 -'+(20+k),'none',.56,gold))+
    eye+group('translate(200) scale(-1 1)',eye)+path('M99 81L94 95L102 96 M96 109H104','none',1.2)+path(lips,'#92462f',.65)+
    (cut==='metal'?wheel(99,86,33):'');
  return print(path(hair[cut],ink)+path(hair[cut],hatch)+path(bust,wash)+path(bust,hatch)+
    side+group('translate(200) scale(-1 1)',side)+
    group('rotate('+tilt*2+' 100 98)',profile ?
      group(i%2 ? 'translate(200) scale(-1 1)' : '',faceSide+ornaments[accessory]) :
      front+ornaments[accessory])+wheel(100,157,coat==='mail'?14:8,8),Number(tone));
}
