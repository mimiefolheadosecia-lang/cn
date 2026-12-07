(function(){
"use strict";
var C=window.CN,S=C.S,$=C.$,t=C.t;
var STUN={iceServers:[{urls:"stun:stun.l.google.com:19302"}]};
var pc=null,localStream=null,chamando=false;
function novaPC(){
if(pc)return pc;
pc=new RTCPeerConnection(STUN);
pc.onicecandidate=function(e){if(e.candidate)C.sinal({k:"call",a:"ice",c:e.candidate});};
pc.ontrack=function(e){var au=$("audioRemoto");if(au){au.srcObject=e.streams[0];au.play().catch(function(){});}};
pc.onconnectionstatechange=function(){
if(pc&&(pc.connectionState==="failed"||pc.connectionState==="closed"))fecha(false);
};
return pc;
}
function pegaAudio(){
if(localStream)return Promise.resolve(localStream);
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return Promise.reject(new Error("sem mic"));
return navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){localStream=s;return s;});
}
function abre(txt,recebendo){
chamando=true;
var q=$("chamadaQuem");if(q)q.textContent=txt;
var ac=$("bAceitar"),re=$("bRecusar");
if(ac)ac.style.display=recebendo?"inline-block":"none";
if(re)re.textContent=recebendo?t("re"):t("fi");
var d=$("chamada");if(d)d.style.display="flex";
}
function fecha(avisar){
if(avisar!==false&&chamando)C.sinal({k:"call",a:"end"});
chamando=false;
if(pc){try{pc.close();}catch(e){}pc=null;}
if(localStream){try{localStream.getTracks().forEach(function(tr){tr.stop();});}catch(e){}localStream=null;}
var au=$("audioRemoto");if(au)au.srcObject=null;
var d=$("chamada");if(d)d.style.display="none";
}
function ligar(){
pegaAudio().then(function(s){
var p=novaPC();
s.getTracks().forEach(function(tr){p.addTrack(tr,s);});
return p.createOffer();
}).then(function(o){return pc.setLocalDescription(o).then(function(){return o;});})
.then(function(o){C.sinal({k:"call",a:"offer",sdp:o.sdp});abre(t("ca"),false);})
.catch(function(){alert(t("mic"));});
}
function atender(){
pegaAudio().then(function(s){
var p=novaPC();
s.getTracks().forEach(function(tr){p.addTrack(tr,s);});
return p.setRemoteDescription({type:"offer",sdp:S.rec}).then(function(){return p.createAnswer();});
}).then(function(a){return pc.setLocalDescription(a).then(function(){return a;});})
.then(function(a){C.sinal({k:"call",a:"answer",sdp:a.sdp});abre(t("ch"),false);})
.catch(function(){alert(t("mic"));});
}
function sinal(o){
if(o.a==="offer"){S.rec=o.sdp;abre(t("rc"),true);}
else if(o.a==="answer"){if(pc)pc.setRemoteDescription({type:"answer",sdp:o.sdp}).catch(function(){});abre(t("ch"),false);}
else if(o.a==="ice"){if(pc)pc.addIceCandidate(o.c).catch(function(){});}
else if(o.a==="end"){fecha(false);}
}
C.chamada={ligar:ligar,atender:atender,recusar:function(){fecha(true);},sinal:sinal};
})();
