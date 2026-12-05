(function(){
  var email = 'info@apathtojannah.com';
  function inject(){
    var base = document.querySelector('footer.site-foot .foot-base');
    if (!base || base.querySelector('a[data-contact]')) return;
    var span = document.createElement('span');
    var link = document.createElement('a');
    link.href = 'mailto:' + email;
    link.textContent = email;
    link.setAttribute('dir', 'ltr');
    link.setAttribute('data-contact', '1');
    link.style.color = 'inherit';
    span.appendChild(link);
    base.appendChild(span);
  }
  function start(){
    var app = document.getElementById('app');
    if (app && window.MutationObserver) {
      new MutationObserver(inject).observe(app, { childList: true, subtree: true });
    }
    inject();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
