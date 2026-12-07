(function(){
"use strict";
var I=!!window.BLUE_INTL;
var S={lang:"pt",code:null,name:null,key:null,topic:null,msgs:[],seen:{},meus:{},mq:null,st:"cn",rec:null,chunks:[],fila:[],novo:false,uid:null,av:{},pc:null,loc:null};
var LG=[["pt","Português"],["es","Español"],["en","English"],["ru","Русский"]];
function $(i){return document.getElementById(i);}
function E(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c];});}
window.CN={S:S,LG:LG,I:I,$:$,E:E};
})();
