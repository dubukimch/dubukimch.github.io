/* The model clock runs through one local city day in 80 seconds of visible motion. */
(() => {
  "use strict";
  const dayLength = 80;
  // Local time, light direction, sky fill, sunlight, horizon, lamp level and street activity.
  const stops = [
    [0,   [-.40,.68,-.58], [.22,.27,.39], [.16,.20,.33], [.08,.13,.23], 1,    .09],
    [4,   [-.50,.58,-.45], [.24,.28,.42], [.19,.22,.32], [.14,.19,.32], .98,  .12],
    [5.6, [-.90,.30, .10], [.43,.43,.59], [.58,.33,.35], [.65,.57,.70], .62,  .31],
    [7.2, [-.80,.48, .37], [.56,.58,.65], [.64,.49,.36], [.84,.84,.82], .07,  .81],
    [9.5, [-.58,.91, .47], [.60,.64,.68], [.56,.52,.45], [.78,.86,.87], 0,    .96],
    [14,  [-.45,.97, .46], [.63,.65,.67], [.54,.51,.44], [.80,.86,.86], 0,   1],
    [16.8,[ .27,.86, .64], [.62,.59,.60], [.64,.49,.32], [.88,.81,.69], .04,  .97],
    [18.6,[ .78,.36, .54], [.54,.39,.42], [.86,.45,.24], [.91,.58,.43], .46,  .77],
    [20,  [ .76,.31, .37], [.36,.34,.50], [.50,.30,.37], [.50,.38,.54], .84,  .49],
    [22,  [ .26,.66,-.41], [.22,.27,.40], [.18,.20,.32], [.11,.15,.26], 1,    .19],
    [24,  [-.40,.68,-.58], [.22,.27,.39], [.16,.20,.33], [.08,.13,.23], 1,    .09]
  ];
  function sample(hour) {
    const end = stops.findIndex(key => key[0] > hour);
    const a = stops[end-1], b = stops[end];
    const fraction = (hour-a[0])/(b[0]-a[0]);
    const t = fraction*fraction*(3-2*fraction);
    const mix = (x,y) => x+(y-x)*t;
    const vector = key => a[key].map((v,i) => mix(v,b[key][i]));
    const sun = vector(1), length = Math.hypot(...sun);
    return {sun:sun.map(x=>x/length), ambient:vector(2), direct:vector(3), sky:vector(4),
      night:mix(a[5],b[5]), activity:mix(a[6],b[6])};
  }
  function phase(hour) {
    if (hour>=7.2 && hour<17) return "day";
    if (hour>=17 && hour<20.3) return "dusk";
    if (hour>=4.6 && hour<7.2) return "dawn";
    return "night";
  }
  window.CityClock = {dayLength,sample,phase};
})();
