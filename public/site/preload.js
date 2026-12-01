/* Preloader: created by script only, so without JS the page is simply there. Sunnu's voice. External file (the server's CSP allows no inline scripts). */
(function(){
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var p=document.createElement('div');p.id='pre';p.setAttribute('role','status');
  p.innerHTML='<div class="pre-in"><div class="pre-win" aria-hidden="true"><div class="pre-names"><span>Hinglish</span><span>\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD</span><span>\u09AC\u09BE\u0982\u09B2\u09BE</span><span>\u092E\u0930\u093E\u0920\u0940</span><span>English</span><span class="hit" lang="hi">\u0939\u093F\u0902\u0926\u0940</span></div><div class="pre-scale"></div><i class="pre-needle"></i></div><p class="pre-say" id="preSay">Station dhoondh raha hoon\u2026</p></div>';
  document.body.appendChild(p);document.documentElement.classList.add('is-loading');
  setTimeout(function(){document.documentElement.classList.remove('is-loading');if(p.parentNode)p.parentNode.removeChild(p)},6000);
})();
