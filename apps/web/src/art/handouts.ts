import { group, hatch, ink, gold, oval, paper, path, print, repeat, wheel } from './engraving';
export default function sample(i:number) {
  const edge = i===1?'L142 163L122 146L100 165L82 152L55 170L35 148':'L165 163L35 167';
  const sheet = path('M32 35L167 31L161 92'+edge+'Z',i===7?'#13352a':paper)+
    path('M41 43H155V152H43Z M42 60H155M74 47H120V54H74Z','none',.8,i===7?'#67ed9f':ink);
  const ruled = repeat(9,k=>path('M51 '+(68+k*9)+'h'+(95-k%3*9),'none',.6));
  const art = [
    ruled+path('M64 60V149M122 60V149')+oval(126,119,20,19,hatch,'#a53220'),
    ruled+repeat(5,k=>path('M'+(53+k*20)+' 62v79'))+wheel(82,106,21,8),
    repeat(90,k=>oval(55+k%10*10,68+Math.floor(k/10)*9,2,3,k%7<2?ink:gold)),
    repeat(6,k=>group('translate('+k*4+' 0)',path('M43 48L60 69L57 90L79 103L65 131L81 157','none',.7,'#245661')))+wheel(119,104,29,8),
    ruled+path('M50 105L61 102L69 111L74 65L82 121L91 100H119L127 74L131 104H146','none',2,'#933c27'),
    path('M35 41L100 112L165 37M38 159L83 96M117 96L162 157',gold)+oval(100,107,22,23,'#932a24')+wheel(100,107,15,6),
    repeat(5,k=>group('rotate('+k*36+' 100 105)',oval(100,105,44,17,'none')))+wheel(100,105,19,7),
    repeat(19,k=>path('M50 '+(65+k*4)+'h'+(30+k*17%69),'none',1.6,'#8de9a4')),
    repeat(8,k=>path('M'+(49+k*14)+' 64v78','none',1,'#913833'))+wheel(99,83,23,8)+path('M80 91L121 91L107 132H93Z','#963029')
  ];
  return print(group('rotate('+(i%2?6:-7)+' 100 100)',sheet+art[i]),i);
}
