/* FORMA — ponto de integração pública da Central de Aprendizado. */
(function(){
 'use strict';
 function expose(){
  if(!window.FORMALearning)return false;
  window.formaOpenLearningCenter=window.FORMALearning.open;
  window.formaStartCompleteTutorial=window.FORMALearning.startComplete;
  window.formaStartContextTutorial=window.FORMALearning.startForCurrentScreen;
  return true;
 }
 if(expose())return;
 let attempts=0;
 const timer=setInterval(function(){attempts++;if(expose()||attempts>=40)clearInterval(timer);},50);
})();