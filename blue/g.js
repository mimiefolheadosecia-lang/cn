(function(){
"use strict";
var C=window.CN,S=C.S,$=C.$,t=C.t;
function mandaTexto(){
var i=$("txt"),v=i.value.trim();
if(!v)return;
i.value="";
enviar({k:"txt",v:v});
}
function lerArquivo(f,kind){
if(!f)return;
if(f.size>120000){alert(t("gr"));return;}
var r=new FileReader();
r.onload=function(){enviar({k:kind,v:r.result,fn:f.name});};
r.readAsDataURL(f);
}
function init(){
try{S.lang=localStorage.getItem("cnlang")||(C.I?"en":"pt");}catch(e){S.lang=C.I?"en":"pt";}
montaLang();aplicaTextos();
var m=(location.hash||"").match(/c=([A-Za-z0-9-]+)/);
if(m&&$("codigo"))$("codigo").value=C.limpa(m[1]);
if($("bCriar"))$("bCriar").onclick=function(){
var n=$("nome").value.trim();
if(!n){$("nome").focus();return;}
S.name=n;
var c=C.novo();
$("codigo").value=c;
entrar(c,true);
};
if($("bEntrar"))$("bEntrar").onclick=function(){
var n=$("nome").value.trim();
if(!n){$("nome").focus();return;}
var c=C.limpa($("codigo").value);
if(c.length!==7){$("codigo").focus();return;}
S.name=n;
entrar(c,false);
};
if($("bCopiar"))$("bCopiar").onclick=copiar;
if($("bEnv"))$("bEnv").onclick=mandaTexto;
if($("txt"))$("txt").onkeydown=function(e){if(e.key==="Enter"){e.preventDefault();mandaTexto();}};
if($("bFoto"))$("bFoto").onclick=function(){$("fFoto").click();};
if($("fFoto"))$("fFoto").onchange=function(){lerArquivo(this.files[0],"img");this.value="";};
if($("bArq"))$("bArq").onclick=function(){$("fArq").click();};
if($("fArq"))$("fArq").onchange=function(){lerArquivo(this.files[0],"arq");this.value="";};
if($("bLoc"))$("bLoc").onclick=function(){
if(!navigator.geolocation){alert(t("loc"));return;}
navigator.geolocation.getCurrentPosition(function(p){
enviar({k:"loc",lat:p.coords.latitude.toFixed(5),lng:p.coords.longitude.toFixed(5)});
},function(){alert(t("loc"));},{timeout:12000,enableHighAccuracy:false});
};
if($("bCham"))$("bCham").onclick=function(){if(C.chamada)C.chamada.ligar();};
if($("bAceitar"))$("bAceitar").onclick=function(){if(C.chamada)C.chamada.atender();};
if($("bRecusar"))$("bRecusar").onclick=function(){if(C.chamada)C.chamada.recusar();};
window.addEventListener("hashchange",function(){
var h=(location.hash||"").match(/c=([A-Za-z0-9-]+)/);
if(h&&$("codigo")&&!S.code)$("codigo").value=C.limpa(h[1]);
});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);
else init();
})();
