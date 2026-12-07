(function(){
"use strict";
var C=window.CN;
function hx(b){var a=new Uint8Array(b),s="",i;for(i=0;i<a.length;i++)s+=("0"+a[i].toString(16)).slice(-2);return s;}
function b64(b){var a=new Uint8Array(b),s="",i;for(i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s);}
function ub(s){var b=atob(s),a=new Uint8Array(b.length),i;for(i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;}
function sha(s){return crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)).then(hx);}
function chave(c){return crypto.subtle.importKey("raw",new TextEncoder().encode(c),"PBKDF2",false,["deriveKey"]).then(function(b){return crypto.subtle.deriveKey({name:"PBKDF2",salt:new TextEncoder().encode("cnblue-v1"),iterations:120000,hash:"SHA-256"},b,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);});}
function cif(k,o){var iv=crypto.getRandomValues(new Uint8Array(12));return crypto.subtle.encrypt({name:"AES-GCM",iv:iv},k,new TextEncoder().encode(JSON.stringify(o))).then(function(ct){var a=new Uint8Array(12+ct.byteLength);a.set(iv,0);a.set(new Uint8Array(ct),12);return b64(a);});}
function dec(k,s){var a=ub(s);return crypto.subtle.decrypt({name:"AES-GCM",iv:a.subarray(0,12)},k,a.subarray(12)).then(function(p){return JSON.parse(new TextDecoder().decode(p));});}
var AL="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function novo(){var a=new Uint8Array(6);crypto.getRandomValues(a);var s="",i;for(i=0;i<6;i++)s+=AL.charAt(a[i]%AL.length);return s.slice(0,3)+"-"+s.slice(3);}
function limpa(v){var s=String(v||"").toUpperCase().replace(/[^A-Z0-9]/g,"");if(s.length>6)s=s.slice(0,6);return s.length===6?s.slice(0,3)+"-"+s.slice(3):s;}
function MQTT(){this.ws=null;this.ready=false;this.onmsg=null;this.onst=null;this.ka=null;this.i=0;this.parado=false;this.filtros=[];}
MQTT.prototype.rl=function(n){var a=[];do{var d=n%128;n=Math.floor(n/128);if(n>0)d|=128;a.push(d);}while(n>0);return a;};
MQTT.prototype.st=function(s){var b=new TextEncoder().encode(s);return [b.length>>8,b.length&255].concat(Array.prototype.slice.call(b));};
MQTT.prototype.stop=function(){this.parado=true;clearInterval(this.ka);if(this.ws){try{this.ws.close();}catch(e){}}this.ws=null;this.ready=false;};
MQTT.prototype.connect=function(f,om,os){
var self=this;this.filtros=f;this.onmsg=om;this.onst=os;this.parado=false;
var urls=["wss://broker.emqx.io:8084/mqtt","wss://test.mosquitto.org:8081/mqtt","wss://broker.hivemq.com:8884/mqtt"];
function tenta(){
if(self.parado)return;
var url=urls[self.i%urls.length];self.i++;os("cn");
var ws;try{ws=new WebSocket(url,"mqtt");}catch(e){return setTimeout(tenta,3000);}
ws.binaryType="arraybuffer";self.ws=ws;
ws.onopen=function(){var cid="cn"+Math.random().toString(36).slice(2,10);ws.send(new Uint8Array([0x10].concat(self.rl(10+2+cid.length),self.st("MQTT"),[4,2,0,45],self.st(cid))));};
ws.onmessage=function(ev){
var d=new Uint8Array(ev.data),tp=d[0]>>4;
if(tp===2){self.ready=true;os("on");for(var i=0;i<self.filtros.length;i++){var f=self.filtros[i];ws.send(new Uint8Array([0x82].concat(self.rl(5+f.length),[0,i+1],self.st(f),[0])));}clearInterval(self.ka);self.ka=setInterval(function(){try{ws.send(new Uint8Array([0xC0,0]));}catch(e){}},25000);}
else if(tp===3){var p=1,mul=1,len=0,b;do{b=d[p++];len+=(b&127)*mul;mul*=128;}while(b&128);var tl=(d[p]<<8)|d[p+1];p+=2;var top=new TextDecoder().decode(d.subarray(p,p+tl));p+=tl;var pl=new TextDecoder().decode(d.subarray(p,p+(len-2-tl)));if(self.onmsg)self.onmsg(top,pl);}
};
ws.onclose=function(){self.ready=false;clearInterval(self.ka);if(!self.parado){os("off");setTimeout(tenta,2500);}};
ws.onerror=function(){try{ws.close();}catch(e){}};
}
tenta();
};
MQTT.prototype.pub=function(top,pl,ret){
if(!this.ws||!this.ready)return false;
var p=Array.prototype.slice.call(new TextEncoder().encode(pl));
try{this.ws.send(new Uint8Array([ret?0x31:0x30].concat(this.rl(2+top.length+p.length),this.st(top),p)));return true;}catch(e){return false;}
};
C.hx=hx;C.b64=b64;C.ub=ub;C.sha=sha;C.chave=chave;C.cif=cif;C.dec=dec;C.novo=novo;C.limpa=limpa;C.MQTT=MQTT;
})();
