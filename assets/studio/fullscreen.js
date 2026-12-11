(() => {
  const root = document.documentElement;
  const standard = typeof root.requestFullscreen === 'function' &&
    typeof document.exitFullscreen === 'function' && document.fullscreenEnabled !== false;
  const webkit = typeof root.webkitRequestFullscreen === 'function' &&
    typeof document.webkitExitFullscreen === 'function' && document.webkitFullscreenEnabled !== false;
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (installed && !standard && !webkit) return;

  const button = document.createElement('button');
  button.id = 'portfolio-fullscreen';
  button.type = 'button';
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg><span></span>';
  const icon = button.querySelector('path');
  const label = button.querySelector('span');
  const current = () => document.fullscreenElement || document.webkitFullscreenElement;
  const navigation = document.querySelector('header nav');
  let headerInView = true;
  function placeButton() {
    button.classList.toggle('screen-toggle-floating', !navigation || (!headerInView && current() === root));
  }
  function sync() {
    const active = current() === root;
    const enterLabel = standard || webkit ? '전체화면' : '전체화면 안내';
    label.textContent = active ? '원래 화면' : enterLabel;
    button.title = label.textContent;
    icon.setAttribute('d', active
      ? 'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6'
      : 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5');
    placeButton();
  }

  const shortcuts = navigation?.querySelector('.quick-menu');
  if (shortcuts) {
    shortcuts.before(button);
  } else if (navigation) {
    if (navigation.closest('.site-header')) {
      navigation.append(button);
    } else {
      navigation.parentElement.classList.add('portfolio-toolbar');
      navigation.after(button);
    }
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        headerInView = entry.isIntersecting;
        placeButton();
      });
      observer.observe(navigation.closest('header'));
    }
  } else {
    document.body.prepend(button);
  }

  function showHelp(message) {
    if (document.getElementById('portfolio-screen-help')) return;
    const dialog = document.createElement('dialog');
    if (typeof dialog.showModal !== 'function') {
      window.alert(message);
      return;
    }
    dialog.id = 'portfolio-screen-help';
    dialog.setAttribute('aria-labelledby', 'portfolio-screen-title');
    dialog.setAttribute('aria-describedby', 'portfolio-screen-message');
    dialog.innerHTML = '<h2 id="portfolio-screen-title">전체화면 안내</h2><p id="portfolio-screen-message"></p><form method="dialog"><button type="submit" autofocus>닫기</button></form>';
    dialog.querySelector('p').textContent = message;
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      dialog.remove();
      button.focus({preventScroll: true});
    }, {once: true});
    dialog.showModal();
  }

  const appleMobile = 'standalone' in navigator || /iPhone|iPad|iPod/.test(navigator.userAgent);
  const homeScreenHelp = 'Safari의 공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요. ‘웹 앱으로 열기’가 보이면 켠 뒤 추가하세요. 홈 화면의 포트폴리오 아이콘으로 열면 주소창 없이 볼 수 있습니다.';
  function onFailure() {
    const canUseHomeScreen = appleMobile && !installed && current() !== root;
    showHelp(canUseHomeScreen ? homeScreenHelp : '브라우저가 화면 전환을 허용하지 않았습니다. 브라우저에서 이 페이지를 직접 열고 다시 눌러 주세요.');
  }
  button.addEventListener('click', async () => {
    try {
      if (standard) {
        if (current() === root) await document.exitFullscreen();
        else await root.requestFullscreen({navigationUI: 'hide'});
      } else if (webkit) {
        if (current() === root) await document.webkitExitFullscreen();
        else await root.webkitRequestFullscreen();
      } else if (appleMobile) {
        showHelp(homeScreenHelp);
      } else {
        showHelp('이 브라우저에서는 버튼으로 전체화면을 열 수 없습니다. 기기의 기본 브라우저에서 페이지를 열거나 브라우저 메뉴의 전체화면 기능을 이용하세요.');
      }
    } catch {
      onFailure();
    }
  });
  document.addEventListener('webkitfullscreenerror', event => {
    if (event.target === root) onFailure();
  });
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  window.addEventListener('pageshow', sync);
  sync();
})();
