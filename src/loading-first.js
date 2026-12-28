(function(){
 var ja=navigator.language.indexOf('ja')===0
 try{var kept=localStorage.getItem('lrfs40.ja');if(kept!==null)ja=kept==='true'}catch(e){}
 var q=function(s){return document.querySelector('#loading '+s)}
 q('.cap').textContent=ja?'準備中':'LOADING'
 q('h2').textContent=ja?'月面ロボット工場シミュレーター':'Lunar Robot Factory Simulator'
 q('.step').textContent=ja?'ゲームを読み込んでいます':'Reading the game'
})()
