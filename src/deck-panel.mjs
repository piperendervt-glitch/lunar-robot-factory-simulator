import {box as B,cyl as C} from './mesh.mjs'

export const deckWidth=kind=>kind==='parcel'?.18:kind==='methane'?.58:.74
export function deckPanel(kind){
 const dark='242d38',steel='a3acb8',white='e4e7e9',gold='edb84d'
 const width=deckWidth(kind)
 B(0,0,0,width,.16,.46,steel,.014)
 B(0,-.088,0,width-.03,.02,.434,dark)
 if(kind==='rack'){
  for(let i=0;i<6;i++){
   const z=.17-i*.068
   B(0,-.11,z,.64,.037,.056,white)
   for(let j=-6;j<=6;j++)B(j*.035,-.133,z,.017,.01,.044,'111922')
   B(-.28,-.135,z,.042,.012,.02,'de511b')
  }
 }else if(kind==='tank'||kind==='methane'){
  for(const sign of [-1,1]){
   const x=sign*width*.21
   C(x,-.105,0,.098,.375,white,16,.024)
   C(x,-.105,0,.1,.047,kind==='tank'?'377c94':gold,16)
   for(const z of [-.136,.136])C(x,-.105,z,.1,.02,steel,16)
  }
 }else if(kind==='extractor'){
  for(const sign of [-1,1]){
   B(.22*sign,-.12,0,.192,.07,.36,white,.012)
   for(let j=0;j<5;j++)B(.22*sign,-.165,.12-j*.06,.16,.03,.022,'586574')
  }
  C(0,-.14,0,.09,.36,gold,14)
  for(let i=-1;i<=1;i++)C(0,-.14,i*.128,.101,.024,steel,14)
 }else B(0,-.11,0,.102,.04,.128,gold)
}
