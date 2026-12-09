/* Preserve a visible project still across same-origin document navigation. */
(() => {
  if (!('onpagereveal' in window)) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function nameStills(event) {
    const transition = event.viewTransition;
    if (!transition) return;
    // The outgoing transition's ready promise rejects as the browser hides the page.
    transition.ready.catch(() => {});
    if (reduce.matches) {
      transition.skipTransition();
      return;
    }
    const from = event.type === 'pagereveal' && window.navigation?.activation?.from?.url;
    if (from && new URL(from).pathname === '/' && /^\/(Industry|TeamProject|Game|Vedio)\/$/.test(location.pathname)) {
      transition.types?.add('city-arrival');
      return;
    }
    const tagged = [], names = new Set();
    for (const image of document.querySelectorAll('main img')) {
      if (tagged.length === 3) break;
      const source = image.getAttribute('src') || '';
      if (!/^\/(Industry|TeamProject|Game)\/media\/[a-z0-9-]+\.webp$/.test(source) || !image.complete || !image.naturalWidth) continue;
      const box = image.getBoundingClientRect();
      if (box.width < 140 || box.height < 65 || box.bottom < 40 || box.top > innerHeight - 40 || box.right < 40 || box.left > innerWidth - 40) continue;
      if (image.checkVisibility && !image.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
      const name = 'portfolio' + source.slice(0,-5).replaceAll('/','-');
      if (names.has(name)) continue;
      names.add(name);tagged.push(image);
      image.style.viewTransitionName = name;
    }
    const clearNames = () => { for (const image of tagged) image.style.removeProperty('view-transition-name'); };
    transition.finished.then(clearNames, clearNames);
  }
  window.addEventListener('pageswap',nameStills);
  window.addEventListener('pagereveal',nameStills);
})();
