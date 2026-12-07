(function(){
"use strict";
var C=window.CN,S=C.S,$=C.$,t=C.t;
function el(tag,cls,txt){var d=document.createElement(tag);if(cls)d.className=cls;if(txt!=null)d.textContent=txt;return d;}
function uid(){var a=new Uint8Array(8);crypto.getRandomValues(a);return C.hx(a);}
function hora(ts){var d=new Date(ts||Date.now());return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);}
function mostra(id,on){var d=$(id);if(!d)return;d.style.display=on?(id==="sala"||id==="chamada"?"flex":"block"):"none";}
function aplicaTextos(){
document.documentElement.lang=S.lang;
var i,n;
n=document.querySelectorAll("[data-t]");
for(i=0;i<n.length;i++)n[i].textContent=t(n[i].getAttribute("data-t"));
n=document.querySelectorAll("[data-tp]");
for(i=0;i<n.length;i++)n[i].placeholder=t(n[i].getAttribute("data-tp"));
n=document.querySelectorAll("[data-tt]");
for(i=0;i<n.length;i++)n[i].title=t(n[i].getAttribute("data-tt"));
status();
if(S.code)mostraLink();
}
function status(){
var d=$("status");if(!d)return;
d.textContent=S.st==="on"?t("on"):(S.st==="off"?t("off"):t("cn"));
d.className=S.st==="on"?"on":(S.st==="off"?"off":"cn");
}
function montaLang(){
var s=$("lang");if(!s)return;
s.innerHTML="";
for(var i=0;i<C.LG.length;i++){
var o=document.createElement("option");
o.value=C.LG[i][0];o.textContent=C.LG[i][1];
if(C.LG[i][0]===S.lang)o.selected=true;
s.appendChild(o);
}
s.onchange=function(){
S.lang=s.value;
try{localStorage.setItem("cnlang",S.lang);}catch(e){}
aplicaTextos();render();
};
}
function mostraLink(){
var l=$("link");if(!l)return;
l.textContent=location.origin+location.pathname+"#c="+S.code;
}
function copiar(){
var txt=location.origin+location.pathname+"#c="+S.code;
var b=$("bCopiar");
function ok(){if(b){b.textContent=t("cpd");setTimeout(function(){b.textContent=t("cp");},1600);}}
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(ok,function(){});}
else{var a=document.createElement("textarea");a.value=txt;document.body.appendChild(a);a.select();try{document.execCommand("copy");ok();}catch(e){}document.body.removeChild(a);}
}
function entrar(code,novo){
S.code=code;S.novo=!!novo;S.uid=uid();S.msgs=[];S.seen={};S.meus={};
C.chave(code).then(function(k){S.key=k;return C.sha(code);}).then(function(h){
S.topic="cnblue/"+h.slice(0,20);
mostra("entrada",false);mostra("sala",true);
if(S.novo)mostra("linkbox",true);
mostraLink();
conectar();
render();
});
}
function conectar(){
if(S.mq)S.mq.stop();
S.mq=new C.MQTT();
S.mq.connect([S.topic],receber,function(st){S.st=st;status();});
}
function receber(top,pl){
if(!S.key)return;
C.dec(S.key,pl).then(function(o){
if(!o||o.i===S.uid)return;
if(o.k==="call"){if(C.chamada)C.chamada.sinal(o);return;}
if(o.id&&S.seen[o.id])return;
if(o.id)S.seen[o.id]=1;
S.msgs.push(o);render();
}).catch(function(){});
}
function enviar(o){
o.i=S.uid;o.n=S.name;o.ts=Date.now();o.id=uid();
S.meus[o.id]=1;S.msgs.push(o);render();
C.cif(S.key,o).then(function(s){if(S.mq)S.mq.pub(S.topic,s,false);});
}
function enviarSinal(o){
o.i=S.uid;o.n=S.name;o.ts=Date.now();
C.cif(S.key,o).then(function(s){if(S.mq)S.mq.pub(S.topic,s,false);});
}
C.sinal=enviarSinal;
function bolha(o){
var eu=!!S.meus[o.id];
var b=el("div","m"+(eu?" eu":""));
if(!eu&&o.n)b.appendChild(el("div","nm",o.n));
if(o.k==="img"){var im=el("img");im.src=o.v;b.appendChild(im);}
else if(o.k==="arq"){var a=el("a",null,o.fn||t("ar"));a.href=o.v;a.download=o.fn||"arquivo";b.appendChild(a);}
else if(o.k==="loc"){var a2=el("a",null,"\uD83D\uDCCD "+t("lo"));a2.href="https://www.google.com/maps?q="+o.lat+","+o.lng;a2.target="_blank";a2.rel="noopener";b.appendChild(a2);}
else b.appendChild(document.createTextNode(String(o.v==null?"":o.v)));
b.appendChild(el("div","hr",hora(o.ts)));
return b;
}
function render(){
var d=$("msgs");if(!d)return;
d.innerHTML="";
if(!S.msgs.length){d.appendChild(el("div","vz",t("vz")));return;}
for(var i=0;i<S.msgs.length;i++)d.appendChild(bolha(S.msgs[i]));
d.scrollTop=d.scrollHeight;
}
window.montaLang=montaLang;window.aplicaTextos=aplicaTextos;window.status=status;window.mostraLink=mostraLink;window.copiar=copiar;window.entrar=entrar;window.conectar=conectar;window.receber=receber;window.enviar=enviar;window.render=render;
})();
