// GitHub Pages on a case-sensitive host may receive the original lowercase bookmark.
if (/^\/Game\/dokebi-punch-fight(?:\/index\.html|\/)?$/.test(location.pathname)) {
  location.replace('/Game/Dokebi-Punch-Fight/' + location.search + location.hash);
}
