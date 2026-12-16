import { group, hatch, ink, gold, oval, paper, path, print, repeat, wash, wheel } from './engraving';
const cross = path('M94 87H106V101H120V113H106V127H94V113H80V101H94Z','#92352d');
const lines = repeat(9,i=>path('M67 '+(76+i*9)+'h66','none',.65));
const bodies = [
 'M79 59H121L123 85Q166 133 124 158H76Q34 133 77 85Z',
 'M83 55H117V87L146 106L130 157H70L54 106L83 87Z',
 'M85 45H115V92Q152 111 130 145Q99 178 70 145Q48 111 85 92Z',
 'M82 50H118L114 98L137 143L117 165H83L63 143L86 98Z'
];
function bottle(i:number) {
 const body = bodies[i%4];
 return path(body,wash)+path(body,hatch)+path('M76 44H124V58H76ZM72 107Q100 118 128 107L125 139Q100 149 75 139Z',gold)+
   path('M87 63V85L72 99 M79 119H91','none',2,paper)+wheel(100,125,13,5+i%5);
}
const roll = (r:number) => oval(100,134,r,16,paper)+path('M'+(100-r)+' 64v70q'+r+' 34 '+(2*r)+' 0V64Z',paper)+lines+
  oval(100,64,r,18,paper)+repeat(7,i=>oval(100,64,r-i*4,16-i*2,'none'))+oval(100,64,8,4,ink);
const bag = (round:number) => path('M76 78V57Q100 46 124 57V78M40 89Q40 72 60 72H140Q160 72 160 89V'+round+'Q154 152 133 152H67Q40 152 40 '+round+'Z',wash)+
 path('M42 100Q100 120 158 100V135L141 150H60L43 133Z',hatch)+path('M61 73V148M139 73V148','none',4,gold)+cross;
const torch = (length:number) => path('M73 69L84 92V'+length+'Q100 '+(length+9)+' 116 '+length+'V92L127 69Z',wash)+
 repeat(7,i=>path('M84 '+(94+i*5)+'q16 6 32 0'))+oval(100,65,30,21,gold)+oval(100,65,24,16,paper)+oval(100,65,11,8)+oval(100,65,5,3,paper);
const picks = (n:number) => repeat(n,i=>group('rotate('+(i*25-12*(n-1))+' 100 140)',path('M94 154V105H98V39H111L116 49H104V105H108V154Z',wash)+oval(101,143,4)))+wheel(100,143,13);
export default function gear(i:number) {
 const subjects = [
  roll(38)+cross,bag(117),roll(32)+path('M64 92L135 119V133L64 107Z',gold),bag(139)+wheel(100,66,9),
  bag(145)+path('M40 86H160M41 137H159M53 74V147M147 74V147','none',3,gold),
  bottle(1),bottle(0)+cross,torch(164),torch(151)+wheel(100,135,11),torch(133),
  picks(3),picks(5),bottle(2),bottle(3)+cross,oval(100,111,47,49)+lines+path('M86 67V51H111V65M106 50Q139 17 142 55',gold)+wheel(100,108,17),
  path('M65 92Q45 12 100 33Q155 12 135 92L124 133H76ZM61 78H139L120 55H80ZM57 149H143L129 128H71Z',wash)+oval(100,105,27,29,gold)+path('M100 126Q81 117 104 86Q119 117 100 126',paper),
  path('M75 47H125L115 70Q181 145 100 155Q19 145 85 70Z',wash)+wheel(100,110,26,8)+path('M72 68H128M95 153L93 170M105 153L108 170','none',3,gold),
  path('M64 37H136V163L113 151L91 166L63 153Z',paper)+path('M74 53H124L86 83L117 107L79 124M94 47L102 146M117 79L73 94','none',4,'#92352d'),
  path('M100 23L144 80L120 146L100 172L60 120L54 74ZM100 23L78 80L100 172L119 84ZM54 74L119 84L144 80L78 80Z',wash)+wheel(100,121,17,5),
  bottle(3),wheel(100,106,62,32)+oval(100,106,39,39,paper)+path('M100 61L109 106L100 151L91 106Z',wash),
  path('M76 63H124L110 127L119 143H81L90 127Z',wash)+oval(100,62,28,19)+oval(100,61,19,10,ink)+wheel(100,101,12)+oval(100,154,13,11,'none')
 ];
 return print(group('rotate('+[-21,6,19,-9,0][i%5]+' 100 100)',subjects[i]),[0,0,2,0,2,4,1,3,6,1,2,3,0,3,5,6,4,0,1,3,6,2][i]);
}
