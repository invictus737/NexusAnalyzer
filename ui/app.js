function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), !0).forEach(function (r) { _defineProperty(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }
function _defineProperty(e, r, t) { return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: !0, configurable: !0, writable: !0 }) : e[r] = t, e; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == _typeof(i) ? i : i + ""; }
function _toPrimitive(t, e) { if ("object" != _typeof(t) || !t) return t; var r; if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) { var i = r.call(t, e || "default"); if ("object" != _typeof(i)) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === e ? String : Number)(t); }
function _slicedToArray(r, e) { return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest(); }
function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _iterableToArrayLimit(r, t) { var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r; if (null != e) { var l, n, i, a, u = [], o = !0, f = !1; try { if (i = (e = e.call(r)).next, 0 === t) { if (Object(e) !== e) return; o = !1; } else for (; !(o = (l = i.call(e)).done) && (u.push(l.value), u.length !== t); o = !0); } catch (r) { f = !0, n = r; } finally { try { if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return; } finally { if (f) throw n; } } return u; } }
function _createForOfIteratorHelper(r, e) { var t = "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (!t) { if (Array.isArray(r) || (t = _unsupportedIterableToArray(r)) || e && r && "number" == typeof r.length) { t && (r = t); var _n = 0, F = function F() {}; return { s: F, n: function n() { return _n >= r.length ? { done: !0 } : { done: !1, value: r[_n++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var o, a = !0, u = !1; return { s: function s() { t = t.call(r); }, n: function n() { var r = t.next(); return a = r.done, r; }, e: function e(r) { u = !0, o = r; }, f: function f() { try { a || null == t.return || t.return(); } finally { if (u) throw o; } } }; }
function _unsupportedIterableToArray(r, a) { if (r) { if ("string" == typeof r) return _arrayLikeToArray(r, a); var t = {}.toString.call(r).slice(8, -1); return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
(function (root, factory) {
  if ((typeof module === "undefined" ? "undefined" : _typeof(module)) === 'object' && module.exports) module.exports = factory();else root.NexusSpectrum = factory();
})(typeof window !== 'undefined' ? window : this, function () {
  function geometry(width, dpr) {
    var left = Math.round(36 * dpr),
      right = Math.round((width - 36) * dpr);
    return {
      left: left,
      right: right,
      columns: Math.max(1, right - left),
      dpr: dpr
    };
  }
  function frequencyAt(column, columns, center, rate) {
    return center + (column / columns - .5) * rate;
  }
  function channelBand(left, width, center, rate, channel) {
    var bandwidthHz = 25000,
      lowerHz = channel - bandwidthHz / 2,
      upperHz = channel + bandwidthHz / 2;
    return {
      left: left + width * (.5 + (lowerHz - center) / rate),
      right: left + width * (.5 + (upperHz - center) / rate),
      center: left + width * (.5 + (channel - center) / rate),
      lowerHz: lowerHz,
      upperHz: upperHz,
      bandwidthHz: bandwidthHz
    };
  }
  function columnForBin(bin, bins, columns) {
    return Math.min(columns - 1, Math.floor(bin * columns / bins));
  }
  function columns(levels, width) {
    var out = new Float64Array(width),
      n = levels.length;
    for (var p = 0; p < width; p++) {
      var a = width <= n ? Math.ceil(p * n / width) : Math.min(n - 1, Math.floor(p * n / width)),
        b = width <= n ? Math.ceil((p + 1) * n / width) : a + 1,
        peak = -Infinity;
      for (var k = a; k < b; k++) if (typeof levels[k] === 'number' && isFinite(levels[k])) peak = Math.max(peak, levels[k]);
      out[p] = peak;
    }
    return out;
  }
  function average(levels, prior, frames) {
    var power = new Float64Array(levels.length),
      db = new Float64Array(levels.length),
      alpha = 1 / Math.max(1, frames);
    for (var i = 0; i < levels.length; i++) {
      var v = levels[i];
      if (typeof v !== 'number' || !isFinite(v)) {
        power[i] = NaN;
        db[i] = NaN;
        continue;
      }
      var p = Math.pow(10, v / 10);
      power[i] = frames > 1 && prior && prior.length === levels.length && isFinite(prior[i]) ? prior[i] + alpha * (p - prior[i]) : p;
      db[i] = 10 * Math.log(Math.max(1e-30, power[i])) / Math.LN10;
    }
    return {
      power: power,
      db: db
    };
  }
  function ordinate(value, hi, lo, top, height) {
    return top + height * (hi - value) / (hi - lo);
  }
  function referenceLevel(levels, previous) {
    var peak = -Infinity;
    for (var i = 0; i < levels.length; i++) if (typeof levels[i] === 'number' && isFinite(levels[i])) peak = Math.max(peak, levels[i]);
    if (!isFinite(peak)) return typeof previous === 'number' && isFinite(previous) ? previous : -20;
    return typeof previous === 'number' && isFinite(previous) && peak <= previous - 5 && peak >= previous - 25 ? previous : Math.ceil((peak + 10) / 10) * 10;
  }
  return {
    geometry: geometry,
    frequencyAt: frequencyAt,
    channelBand: channelBand,
    columnForBin: columnForBin,
    columns: columns,
    average: average,
    referenceLevel: referenceLevel,
    ordinate: ordinate
  };
});
(function (root, factory) {
  if ((typeof module === "undefined" ? "undefined" : _typeof(module)) === 'object' && module.exports) module.exports = factory();else root.NexusRbw = factory();
})(typeof window !== 'undefined' ? window : this, function () {
  var cache = {};
  function fft(re, im, inverse) {
    var n = re.length;
    for (var i = 1, j = 0; i < n; i++) {
      var b = n >> 1;
      for (; j & b; b >>= 1) j ^= b;
      j ^= b;
      if (i < j) {
        var t = re[i];
        re[i] = re[j];
        re[j] = t;
        t = im[i];
        im[i] = im[j];
        im[j] = t;
      }
    }
    for (var len = 2; len <= n; len *= 2) {
      var a = (inverse ? 2 : -2) * Math.PI / len,
        cr = Math.cos(a),
        ci = Math.sin(a);
      for (var start = 0; start < n; start += len) {
        var wr = 1,
          wi = 0;
        for (var _j = 0; _j < len / 2; _j++) {
          var u = start + _j,
            v = u + len / 2,
            vr = re[v] * wr - im[v] * wi,
            vi = re[v] * wi + im[v] * wr;
          re[v] = re[u] - vr;
          im[v] = im[u] - vi;
          re[u] += vr;
          im[u] += vi;
          var _t = wr * cr - wi * ci;
          wi = wr * ci + wi * cr;
          wr = _t;
        }
      }
    }
    if (inverse) for (var _i = 0; _i < n; _i++) {
      re[_i] /= n;
      im[_i] /= n;
    }
  }
  function measure(levels, fs, rbw) {
    var n = levels.length;
    if (!n || n & n - 1 || !(fs > 0) || !(rbw > 0) || rbw > fs / 4) throw Error('Invalid digital RBW configuration');
    var key = [n, fs, rbw].join(':');
    var k = cache[key];
    if (!k) {
      var _re = new Float64Array(n),
        _im = new Float64Array(n);
      var sum = 0;
      for (var j = 0; j < n; j++) {
        var f = Math.min(j, n - j) * fs / n;
        _re[j] = Math.exp(-4 * Math.LN2 * f * f / (rbw * rbw));
        sum += _re[j];
      }
      fft(_re, _im, false);
      k = {
        re: _re,
        im: _im,
        enbw: sum * fs / n
      };
      for (var old in cache) delete cache[old];
      cache[key] = k;
    }
    var re = new Float64Array(n),
      im = new Float64Array(n);
    for (var _j2 = 0; _j2 < n; _j2++) {
      if (!Number.isFinite(levels[_j2])) throw Error('Invalid PSD bin');
      re[_j2] = Math.pow(10, levels[_j2] / 10);
    }
    fft(re, im, false);
    for (var _j3 = 0; _j3 < n; _j3++) {
      var a = re[_j3] * k.re[_j3] - im[_j3] * k.im[_j3];
      im[_j3] = re[_j3] * k.im[_j3] + im[_j3] * k.re[_j3];
      re[_j3] = a;
    }
    fft(re, im, true);
    var db = new Float64Array(n);
    for (var _j4 = 0; _j4 < n; _j4++) {
      db[_j4] = re[_j4] > 0 ? 10 * Math.log(re[_j4]) / Math.LN10 : NaN;
    }
    return {
      db: db,
      power: re,
      enbwHz: k.enbw
    };
  }
  return {
    measure: measure
  };
});
if (!Number.isFinite) Number.isFinite = function (v) {
  return typeof v === "number" && isFinite(v);
};
"use strict";
var tr = function tr(s) {
  return window.NexusI18n.translate(s);
};
var $ = function $(id) {
    return document.getElementById(id);
  },
  ids = ['frequency', 'rate', 'gain', 'fft', 'fps', 'ppm', 'top', 'bottom', 'dc', 'invert', 'audio', 'slot', 'talkgroup', 'listenId', 'muted', 'autoReference', 'rbw', 'averaging', 'reference', 'referenceDbm', 'language'];
var traceDirty = false;
var trace = [],
  traceId = 0,
  traceMissed = 0,
  tracePaused = false,
  traceSession = 0;
var slotSnapshotSample = -1,
  slotSnapshotAt = 0;
var last = {},
  profile = {},
  maxHold = [],
  previousSamples = -1,
  active = false,
  lastReceived = 0;
var spectrumView = {
  key: '',
  sample: -1,
  power: null,
  levels: [],
  reference: null
};
var waterfallKey = '',
  waterfallSample = -1,
  waterfallTimes = [];
var spectral = window.NexusSpectrum,
  rbwPower = window.NexusRbw;
var isIOS = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nexus);
if (window.Nexus && typeof Nexus.version === 'function') $('versionName').textContent = Nexus.version();
function send(action, config) {
  if (isIOS) window.webkit.messageHandlers.nexus.postMessage({
    action: action,
    config: config || {}
  });else if (window.Nexus) {
    if (action === 'start') Nexus.start(JSON.stringify(config));
    if (action === 'stop') Nexus.stop();
    if (action === 'export') Nexus.exportTrace(JSON.stringify(config));
    if (action === 'save') Nexus.saveSettings(JSON.stringify(config));
    if (action === 'audio' && typeof Nexus.audio === 'function') Nexus.audio(JSON.stringify(config));
  }
}
function settings() {
  var c = {};
  var _iterator = _createForOfIteratorHelper(ids),
    _step;
  try {
    for (_iterator.s(); !(_step = _iterator.n()).done;) {
      var id = _step.value;
      c[id] = id === 'language' ? $(id).value : $(id).type === 'checkbox' ? $(id).checked : $(id).type === 'number' || $(id).tagName === 'SELECT' ? Number($(id).value) : $(id).value;
    }
  } catch (err) {
    _iterator.e(err);
  } finally {
    _iterator.f();
  }
  c.profile = profile;
  c.audioRoutingVersion = 1;
  return c;
}
function restore(c) {
  c.rate = 250000;
  if (!c.audioRoutingVersion && (c.slot === undefined || Number(c.slot) === 1)) c.slot = 0;
  for (var _i2 = 0, _arr = ['talkgroup', 'listenId']; _i2 < _arr.length; _i2++) {
    var id = _arr[_i2];
    if (Number(c[id]) > 0) addVoiceOption(id, Number(c[id]));
  }
  window.NexusI18n.apply(c.language === 'ro' ? 'ro' : 'en');
  var _iterator2 = _createForOfIteratorHelper(ids),
    _step2;
  try {
    for (_iterator2.s(); !(_step2 = _iterator2.n()).done;) {
      var _id = _step2.value;
      if (c[_id] !== undefined) {
        if ($(_id).type === 'checkbox') $(_id).checked = !!c[_id];else $(_id).value = c[_id];
      }
    }
  } catch (err) {
    _iterator2.e(err);
  } finally {
    _iterator2.f();
  }
  $('language').value = window.NexusI18n.language;
  profile = c.profile || {};
  showProfile();
  updateMute();
}
window.nexusSettings = function (c) {
  return restore(c);
};
function toast(s) {
  $('toast').textContent = tr(s);
  $('toast').style.display = 'block';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(function () {
    return $('toast').style.display = 'none';
  }, 5000);
}
function showProfile() {
  var p = profile.power,
    f = profile.frequency;
  $('calInfo').textContent = [f ? 'LO: ' + f.ppm.toFixed(3) + ' ppm · ' + f.reference + ' · ' + f.date : tr('LO: no measured reference'), p ? tr('Level: ') + p.offset.toFixed(2) + ' dB · ' + p.reference + ' · ' + p.date : tr('Level: no measured reference')].join(' | ');
}
function powerProfile() {
  var p = profile.power;
  return p && p.frequency === Number($('frequency').value) && p.gain === Number($('gain').value) && p.rate === Number($('rate').value) && p.ppm === Number($('ppm').value) && p.tuning === 'centered-v1' && p.dc === $('dc').checked && p.invert === $('invert').checked ? p : null;
}
function val(x) {
  var n = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 1;
  return typeof x === 'number' && Number.isFinite(x) ? x.toFixed(n) : '—';
}
function metric(id, x) {
  var n = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 1;
  $(id).textContent = val(x, n);
}
window.nexusReceive = function (s) {
  $('slots').classList.remove('stale');
  lastReceived = Date.now();
  last = s;
  active = !!s.running;
  $('state').textContent = tr(s.state || s.error || 'Stopped');
  $('led').className = active && !s.fault ? 'on' : '';
  $('start').disabled = active;
  $('stop').disabled = !active;
  for (var _i3 = 0, _arr2 = ['frequency', 'rate', 'gain', 'fft', 'fps', 'ppm', 'dc', 'invert']; _i3 < _arr2.length; _i3++) {
    var id = _arr2[_i3];
    $(id).disabled = active;
  }
  $('integrity').textContent = s.fault ? tr('Invalid stream') : active && s.packets > 0 ? tr('Transport CRC verified') : active ? tr('Waiting for IQ') : tr('Stream stopped');
  $('sync').className = active && s.locked ? 'locked' : '';
  $('sync').textContent = active && s.locked ? tr('TETRA SYNCHRONIZED') : tr('NOT SYNCHRONIZED');
  for (var _i4 = 0, _arr3 = [['mer', 'merDb', 1], ['evm', 'evmPct', 1], ['peak', 'peakDbfs', 1]]; _i4 < _arr3.length; _i4++) {
    var _arr3$_i = _slicedToArray(_arr3[_i4], 3),
      _id2 = _arr3$_i[0],
      key = _arr3$_i[1],
      n = _arr3$_i[2];
    metric(_id2, active ? s[key] : null, n);
  }
  var recent = Object.prototype.hasOwnProperty.call(s, 'berRecentPct');
  metric('ber', active ? recent ? s.berRecentPct : s.berPct : null, 3);
  $('berDetail').textContent = active && recent ? s.berWindowBits != null ? s.berWindowErrors + '/' + s.berWindowBits + ' ' + tr('errors · 1 s') + ' · ' + tr('session') + ' ' + val(s.berPct, 4) + '%' : tr('Waiting for 1 s of training bits') : tr('% · session training bits');
  $('adcHint').textContent = s.adcRailSamples ? tr('ADC near rail') + ' · ' + s.adcRailSamples : tr('dBFS · watch levels above −1');
  $('adcHint').classList.toggle('overload', !!s.adcRailSamples);
  $('network').textContent = active && s.mcc != null ? s.mcc + ' / ' + s.mnc : '—';
  metric('cc', active ? s.cc : null, 0);
  metric('la', active ? s.la : null, 0);
  $('offset').textContent = val(active ? s.carrierOffsetHz : null) + ' Hz';
  $('ppmLive').textContent = val(active ? s.symbolPpm : null) + ' ppm';
  $('crc').textContent = active ? (s.crcOK || 0) + ' / ' + (s.crcFail || 0) : '—';
  metric('syncLosses', active ? s.syncLosses : null, 0);
  var rows = $('crcChannels').children;
  for (var i = 0; i < rows.length; i++) {
    var ch = active && s.crcChannels ? s.crcChannels[i] : null;
    for (var _i5 = 0, _arr4 = [[1, 'recentOK', 'recentFail'], [2, 'ok', 'fail']]; _i5 < _arr4.length; _i5++) {
      var _arr4$_i = _slicedToArray(_arr4[_i5], 3),
        col = _arr4$_i[0],
        ok = _arr4$_i[1],
        fail = _arr4$_i[2];
      var seen = ch ? ch[ok] + ch[fail] : 0;
      rows[i].children[col].textContent = seen > 0 ? ch[fail] + ' / ' + seen : '—';
    }
  }
  $('encryption').textContent = active && s.encrypted != null ? s.encrypted ? tr('Encryption supported') : tr('No encryption indicator') : '—';
  if (!active || s.samples !== slotSnapshotSample) {
    slotSnapshotSample = s.samples;
    slotSnapshotAt = Date.now();
  }
  var slotStale = Date.now() - slotSnapshotAt > 500;
  for (var _i6 = 0; _i6 < 4; _i6++) {
    var cell = $('slots').children[_i6],
      usage = Array.isArray(s.slotUsage) ? s.slotUsage[_i6] : null,
      known = active && s.locked && !slotStale && typeof usage === 'number' && Number.isFinite(usage) && Math.floor(usage) === usage && usage >= 0 && usage <= 63;
    var state = 'UNKNOWN',
      detail = !active ? 'RX STOPPED' : !s.locked ? 'NO SYNC' : slotStale ? 'STALE' : 'NO AACH',
      kind = 'unknown';
    if (known) {
      if (usage === 0) {
        state = 'FREE';
        detail = 'UNALLOCATED';
        kind = 'free';
      } else if (usage === 1 || usage === 2) {
        state = 'BUSY';
        detail = usage === 1 ? 'CCH' : 'MCCH';
        kind = 'control';
      } else if (usage >= 4) {
        state = 'BUSY';
        detail = 'TCH ' + usage;
        kind = 'busy';
      } else detail = 'RESERVED';
    }
    cell.className = kind;
    cell.querySelector('strong').textContent = tr(state);
    cell.querySelector('small').textContent = tr(detail);
    cell.setAttribute('aria-label', 'TS' + (_i6 + 1) + ' ' + tr(state) + ' · ' + tr(detail));
  }
  var pp = powerProfile();
  metric('power', active && s.channelPowerDbfs != null ? s.channelPowerDbfs + (pp ? pp.offset : 0) : null);
  $('powerUnit').textContent = pp ? tr('dBm · user profile') : tr('dBFS · RRC 0.35');
  $('calibration').textContent = pp ? tr('User-measured level profile · ') + pp.date : tr('Relative levels · no absolute calibration');
  $('samples').textContent = Number(s.samples || 0).toLocaleString(window.NexusI18n.language === 'ro' ? 'ro-RO' : 'en-US');
  updateVoice(s);
  if (Array.isArray(s.trace) && s.trace.length) {
    if (s.traceCount < traceId) {
      traceSession++;
      traceId = 0;
    }
    var fresh = s.trace.filter(function (e) {
      return e.id > traceId;
    });
    if (fresh.length && fresh[0].id > traceId + 1) traceMissed += fresh[0].id - traceId - 1;
    var _iterator3 = _createForOfIteratorHelper(fresh),
      _step3;
    try {
      for (_iterator3.s(); !(_step3 = _iterator3.n()).done;) {
        var e = _step3.value;
        trace.push(_objectSpread(_objectSpread({}, e), {}, {
          session: traceSession
        }));
        traceId = e.id;
      }
    } catch (err) {
      _iterator3.e(err);
    } finally {
      _iterator3.f();
    }
    if (trace.length > 2000) {
      traceMissed += trace.length - 2000;
      trace = trace.slice(-2000);
    }
    if (fresh.length) traceDirty = true;
  }
  if (s.sampleRate) {
    $('span').textContent = s.sampleRate / 1000 + ' kHz · ' + (Number($('rbw').value) ? 'RBW ' + Number($('rbw').value) / 1000 + ' kHz' : 'Raw FFT');
  }
  if (active && $('spectrum').classList.contains('active') && s.spectrumValid && Array.isArray(s.spectrum) && s.samples !== previousSamples) {
    prepareSpectrum(s);
    drawSpectrum(s);
    drawWaterfall(s);
    previousSamples = s.samples;
  }
  if (active && $('tetra').classList.contains('active')) drawConstellation(s);
  if (!active) {
    resetSpectrum();
    drawIdle();
  }
};
function canvas(id) {
  var c = $(id),
    d = Math.min(window.devicePixelRatio || 1, 3),
    w = c.clientWidth,
    h = c.clientHeight;
  if (w < 1 || h < 1) return null;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
  }
  var x = c.getContext('2d');
  x.setTransform(d, 0, 0, d, 0, 0);
  return {
    c: c,
    x: x,
    w: w,
    h: h,
    d: d
  };
}
function range() {
  var hi = Number($('top').value),
    lo = Number($('bottom').value);
  if (!Number.isFinite(hi) || !Number.isFinite(lo) || hi - lo < 20) {
    hi = -20;
    lo = -120;
  }
  if ($('autoReference').checked && spectrumView.levels.length) {
    var span = hi - lo;
    spectrumView.reference = spectral.referenceLevel(spectrumView.levels, spectrumView.reference);
    hi = spectrumView.reference;
    lo = hi - span;
  }
  return {
    hi: hi,
    lo: lo
  };
}
function resetSpectrum() {
  maxHold = [];
  previousSamples = -1;
  spectrumView.key = '';
  spectrumView.sample = -1;
  spectrumView.power = null;
  spectrumView.levels = [];
  waterfallKey = '';
  waterfallSample = -1;
  waterfallTimes = [];
}
function prepareSpectrum(s) {
  var frames = Number($('averaging').value) || 1,
    rbw = Number($('rbw').value) || 0,
    key = [s.centerHz, s.sampleRate, s.fftSize, frames, rbw].join(':');
  if (spectrumView.key !== key) {
    spectrumView.key = key;
    spectrumView.sample = -1;
    spectrumView.power = null;
    spectrumView.reference = null;
    maxHold = [];
    waterfallKey = '';
  }
  if (spectrumView.sample !== s.samples) {
    var averaged = spectral.average(s.spectrum, spectrumView.power, frames);
    spectrumView.power = averaged.power;
    var measured = rbw ? rbwPower.measure(averaged.db, s.sampleRate, rbw) : null;
    spectrumView.levels = measured ? measured.db : averaged.db;
    spectrumView.enbwHz = measured ? measured.enbwHz : null;
    spectrumView.sample = s.samples;
    if ($('hold').checked) {
      if (maxHold.length !== averaged.db.length) maxHold = Array.prototype.slice.call(spectrumView.levels);else for (var i = 0; i < maxHold.length; i++) maxHold[i] = Math.max(maxHold[i], spectrumView.levels[i]);
    } else maxHold = [];
  }
  return spectrumView.levels;
}
function centerReadout(x, width, frequency) {
  x.textAlign = 'center';
  x.fillStyle = '#dcebee';
  x.font = '600 12px Menlo,Consolas,monospace';
  x.fillText('CF ' + (frequency / 1e6).toFixed(6) + ' MHz', width / 2, 18);
}
function drawIdle() {
  for (var _i7 = 0, _arr5 = ['spectrumCanvas', 'waterfall', 'constellation']; _i7 < _arr5.length; _i7++) {
    var id = _arr5[_i7];
    var z = canvas(id);
    if (!z) continue;
    z.x.fillStyle = '#06121b';
    z.x.fillRect(0, 0, z.w, z.h);
    z.x.fillStyle = '#516a83';
    z.x.font = '12px -apple-system,sans-serif';
    z.x.textAlign = 'center';
    z.x.fillText(tr('Waiting for live IQ data'), z.w / 2, z.h / 2);
    if (id === 'spectrumCanvas') centerReadout(z.x, z.w, Number($('frequency').value) * 1e6);
  }
}
function drawSpectrum(s) {
  if (!s.spectrumValid || !Array.isArray(s.spectrum) || !s.spectrum.length) {
    drawIdle();
    return;
  }
  var z = canvas('spectrumCanvas');
  if (!z) return;
  var x = z.x,
    w = z.w,
    h = z.h,
    d = z.d,
    _range = range(),
    hi = _range.hi,
    lo = _range.lo,
    g = spectral.geometry(w, d),
    l = g.left / d,
    r = g.right / d,
    t = 32,
    b = 25,
    pw = r - l,
    ph = Math.max(1, h - t - b),
    levels = prepareSpectrum(s);
  x.clearRect(0, 0, w, h);
  x.fillStyle = '#06121b';
  x.fillRect(0, 0, w, h);
  centerReadout(x, w, s.centerHz);
  x.font = '8px Menlo,Consolas,monospace';
  x.textAlign = 'left';
  x.fillStyle = '#86a8b7';
  x.fillText((Number($('rbw').value) ? 'dBFS / RBW' : 'dBFS/bin') + ' · ' + tr('RF uncalibrated'), l, 29);
  x.font = '9px Menlo,Consolas,monospace';
  x.lineWidth = 1 / d;
  var tickStep = 10,
    labelStep = ph * 10 / (hi - lo) >= 14 ? 10 : 20;
  for (var v = Math.ceil(lo / tickStep) * tickStep; v <= hi; v += tickStep) {
    var y = t + ph * (hi - v) / (hi - lo);
    x.strokeStyle = '#102936';
    x.beginPath();
    x.moveTo(l, y);
    x.lineTo(r, y);
    x.stroke();
    x.fillStyle = '#afc5cf';
    x.textAlign = 'right';
    if (v % labelStep === 0) x.fillText(v, l - 5, y + 3);
  }
  var divisions = pw < 360 ? 2 : 4;
  for (var i = 0; i <= divisions; i++) {
    var px = l + pw * i / divisions;
    x.strokeStyle = '#102936';
    x.beginPath();
    x.moveTo(px, t);
    x.lineTo(px, t + ph);
    x.stroke();
    x.fillStyle = '#afc5cf';
    x.textAlign = i === 0 ? 'left' : i === divisions ? 'right' : 'center';
    x.fillText((spectral.frequencyAt(i, divisions, s.centerHz, s.sampleRate) / 1e6).toFixed(4), px, h - 8);
  }
  var band = spectral.channelBand(l, pw, s.centerHz, s.sampleRate, s.channelHz),
    channelX = band.center;
  x.save();
  x.beginPath();
  x.rect(l, t, pw, ph);
  x.clip();
  x.fillStyle = '#26a7cf16';
  x.fillRect(band.left, t, band.right - band.left, ph);
  x.strokeStyle = '#26a7cf88';
  x.beginPath();
  x.moveTo(band.left, t);
  x.lineTo(band.left, t + ph);
  x.moveTo(band.right, t);
  x.lineTo(band.right, t + ph);
  x.stroke();
  x.fillStyle = '#85c6da';
  x.font = '8px Menlo,Consolas,monospace';
  x.textAlign = 'center';
  x.fillText('25 kHz', channelX, t + 11);
  x.strokeStyle = '#26a7cf55';
  x.beginPath();
  x.moveTo(channelX, t);
  x.lineTo(channelX, t + ph);
  x.stroke();
  function trace(data, color) {
    var values = spectral.columns(data, g.columns);
    x.strokeStyle = color;
    x.lineWidth = 1 / d;
    x.lineJoin = 'round';
    x.beginPath();
    var connected = false;
    for (var col = 0; col < values.length; col++) {
      var _v = values[col];
      if (!Number.isFinite(_v)) {
        connected = false;
        continue;
      }
      var _y = spectral.ordinate(_v, hi, lo, t, ph),
        _px = (g.left + col + .5) / d;
      if (connected) x.lineTo(_px, _y);else x.moveTo(_px, _y);
      connected = true;
    }
    x.stroke();
  }
  if ($('hold').checked && maxHold.length) trace(maxHold, '#56c9f077');
  trace(levels, '#f3db57');
  x.restore();
  $('traceChannel').textContent = val(s.channelPowerDbfs, 1) + ' dBFS';
  $('traceAdc').textContent = val(s.peakDbfs, 1) + ' dBFS';
  $('traceOffset').textContent = val(s.locked ? s.carrierOffsetHz : null, 0) + ' Hz';
  $('rbwReadout').textContent = (Number($('rbw').value) ? 'RBW ' + Number($('rbw').value) / 1000 + ' kHz' : 'BIN ' + (s.sampleRate / s.fftSize).toFixed(1) + ' Hz') + ' · AVG ' + (Number($('averaging').value) || 1) + ' / PK';
  $('traceUnit').textContent = Number($('rbw').value) ? 'dBFS/RBW' : 'dBFS/bin';
  $('rbwInfo').textContent = spectrumView.enbwHz ? 'Gaussian power · ENBW ' + (spectrumView.enbwHz / 1000).toFixed(3) + ' kHz' : '';
}
function color(t) {
  t = Math.max(0, Math.min(1, t));
  var stops = [[7, 17, 38], [27, 51, 108], [13, 134, 165], [53, 216, 181], [239, 207, 104]],
    f = t * 4,
    i = Math.min(3, Math.floor(f)),
    a = f - i;
  return stops[i].map(function (v, k) {
    return Math.round(v + (stops[i + 1][k] - v) * a);
  });
}
var waterfallPalette = [];
for (var i = 0; i < 256; i++) waterfallPalette.push(color(i / 255));
function drawWaterfall(s) {
  if (!s.spectrumValid || !Array.isArray(s.spectrum) || !s.spectrum.length) return;
  var z = canvas('waterfall');
  if (!z) return;
  var c = z.c,
    x = z.x,
    w = z.w,
    h = z.h,
    d = z.d,
    _range2 = range(),
    hi = _range2.hi,
    lo = _range2.lo,
    g = spectral.geometry(w, d),
    step = Math.max(1, Math.round(d)),
    key = [spectrumView.key, c.width, c.height, hi, lo].join(':');
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (waterfallKey !== key) {
    x.fillStyle = '#06121b';
    x.fillRect(0, 0, c.width, c.height);
    waterfallTimes = [];
    waterfallSample = -1;
    waterfallKey = key;
  }
  if (waterfallSample !== s.samples) {
    var values = spectral.columns(spectrumView.levels, g.columns);
    x.drawImage(c, g.left, 0, g.columns, Math.max(1, c.height - step), g.left, step, g.columns, Math.max(1, c.height - step));
    var row = x.createImageData(g.columns, step);
    for (var col = 0; col < g.columns; col++) {
      var v = values[col],
        rgb = Number.isFinite(v) ? waterfallPalette[Math.max(0, Math.min(255, Math.round((v - lo) * 255 / (hi - lo))))] : [6, 18, 27];
      for (var y = 0; y < step; y++) {
        var k = 4 * (y * g.columns + col);
        row.data[k] = rgb[0];
        row.data[k + 1] = rgb[1];
        row.data[k + 2] = rgb[2];
        row.data[k + 3] = 255;
      }
    }
    x.putImageData(row, g.left, 0);
    waterfallTimes.unshift(s.samples / s.sampleRate);
    waterfallTimes.length = Math.min(waterfallTimes.length, Math.ceil(c.height / step));
    waterfallSample = s.samples;
  }
  x.fillStyle = '#06121b';
  x.fillRect(0, 0, g.left, c.height);
  x.fillRect(g.right, 0, c.width - g.right, c.height);
  x.setTransform(d, 0, 0, d, 0, 0);
  x.fillStyle = '#8ba7b5';
  x.font = '8px Menlo,Consolas,monospace';
  x.textAlign = 'right';
  x.fillText('0 s', g.left / d - 5, 10);
  if (waterfallTimes.length > 1) x.fillText((waterfallTimes[0] - waterfallTimes[waterfallTimes.length - 1]).toFixed(1) + ' s', g.left / d - 5, h - 4);
  $('waterLow').textContent = lo;
  $('waterHigh').textContent = hi + (Number($('rbw').value) ? ' dBFS/RBW' : ' dBFS/bin');
}
function drawConstellation(s) {
  var z = canvas('constellation');
  if (!z) return;
  var x = z.x,
    w = z.w,
    h = z.h;
  x.fillStyle = '#06121b';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = '#406072';
  x.beginPath();
  x.moveTo(w / 2, 12);
  x.lineTo(w / 2, h - 12);
  x.moveTo(12, h / 2);
  x.lineTo(w - 12, h / 2);
  x.stroke();
  var scale = Math.min(w, h) * .27;
  x.beginPath();
  x.arc(w / 2, h / 2, scale, 0, Math.PI * 2);
  x.stroke();
  x.strokeStyle = '#8ba7b5';
  for (var _i8 = 0; _i8 < 8; _i8++) {
    var a = _i8 * Math.PI / 4,
      cx = w / 2 + Math.cos(a) * scale,
      cy = h / 2 - Math.sin(a) * scale;
    x.strokeRect(cx - 3, cy - 3, 6, 6);
  }
  x.fillStyle = s.locked ? '#80e843dd' : '#8ca4ad88';
  var _iterator4 = _createForOfIteratorHelper(s.constellation || []),
    _step4;
  try {
    for (_iterator4.s(); !(_step4 = _iterator4.n()).done;) {
      var p = _step4.value;
      if (Number.isFinite(p[0]) && Number.isFinite(p[1])) x.fillRect(w / 2 + p[0] * scale, h / 2 - p[1] * scale, 2, 2);
    }
  } catch (err) {
    _iterator4.e(err);
  } finally {
    _iterator4.f();
  }
}
var _iterator5 = _createForOfIteratorHelper(Array.prototype.slice.call(document.querySelectorAll('[data-tab]'))),
  _step5;
try {
  var _loop = function _loop() {
    var b = _step5.value;
    b.onclick = function () {
      var _iterator8 = _createForOfIteratorHelper(Array.prototype.slice.call(document.querySelectorAll('.tab,.tabs button'))),
        _step8;
      try {
        for (_iterator8.s(); !(_step8 = _iterator8.n()).done;) {
          var t = _step8.value;
          t.classList.remove('active');
        }
      } catch (err) {
        _iterator8.e(err);
      } finally {
        _iterator8.f();
      }
      b.classList.add('active');
      $(b.dataset.tab).classList.add('active');
      if (innerWidth > innerHeight && innerWidth >= 600) window.scrollTo(0, 0);
      if (window.Nexus && typeof Nexus.plots === 'function') Nexus.plots(b.dataset.tab === 'spectrum' ? 1 : b.dataset.tab === 'tetra' ? 2 : 0);
      if (b.dataset.tab === 'tracer') renderTrace();
      if (last.running) {
        if (b.dataset.tab === 'spectrum' && last.spectrumValid && Array.isArray(last.spectrum)) {
          prepareSpectrum(last);
          drawSpectrum(last);
          waterfallKey = '';
          drawWaterfall(last);
        }
        if (b.dataset.tab === 'tetra') drawConstellation(last);
      } else drawIdle();
    };
  };
  for (_iterator5.s(); !(_step5 = _iterator5.n()).done;) {
    _loop();
  }
} catch (err) {
  _iterator5.e(err);
} finally {
  _iterator5.f();
}
$('settingsButton').onclick = function () {
  return $('settings').hidden = false, $('settingsBackdrop').hidden = false;
};
$('closeSettings').onclick = function () {
  $('settings').hidden = true;
  $('settingsBackdrop').hidden = true;
  send('save', settings());
  try {
    localStorage.setItem('config', JSON.stringify(settings()));
  } catch (e) {}
};
$('start').onclick = function () {
  var c = settings();
  if (c.frequency < 400.1 || c.frequency > 509.9 || c.gain < 0 || c.gain > 78 || Math.abs(c.ppm) > 100) {
    toast(tr('Check frequency, gain and LO correction.'));
    return;
  }
  resetSpectrum();
  traceSession++;
  traceId = 0;
  try {
    localStorage.setItem('config', JSON.stringify(c));
  } catch (e) {}
  send('start', c);
};
$('stop').onclick = function () {
  return send('stop');
};
$('calFrequency').onclick = function () {
  if (!active || !last.locked || last.carrierOffsetHz == null || !$('reference').value.trim()) {
    toast(tr('A known, identified and synchronized TETRA reference is required.'));
    return;
  }
  var ppm = Number($('ppm').value) + last.carrierOffsetHz / (last.centerHz || 1) * 1e6;
  if (Math.abs(ppm) > 100) {
    toast(tr('The correction exceeds ±100 ppm.'));
    return;
  }
  $('ppm').value = ppm.toFixed(4);
  profile.frequency = {
    ppm: ppm,
    reference: $('reference').value.trim(),
    date: new Date().toISOString()
  };
  showProfile();
  toast(tr('Correction captured. Stop and restart RX to apply it, then verify again.'));
};
$('calPower').onclick = function () {
  var dbm = Number($('referenceDbm').value);
  if (!active || !last.locked || last.channelPowerDbfs == null || !$('reference').value.trim() || !Number.isFinite(dbm) || dbm < -140 || dbm > 0) {
    toast(tr('An identified reference, synchronized TETRA and valid input level are required.'));
    return;
  }
  profile.power = {
    tuning: 'centered-v1',
    offset: dbm - last.channelPowerDbfs,
    frequency: Number($('frequency').value),
    gain: Number($('gain').value),
    rate: Number($('rate').value),
    ppm: last.ppm,
    dc: $('dc').checked,
    invert: $('invert').checked,
    reference: $('reference').value.trim(),
    date: new Date().toISOString()
  };
  showProfile();
  toast(tr('Level profile captured. Verify it at a second reference level.'));
};
$('resetCal').onclick = function () {
  profile = {};
  $('ppm').value = 0;
  showProfile();
};
try {
  restore(JSON.parse(localStorage.getItem('config') || '{}'));
} catch (e) {}
if (window.Nexus) {
  try {
    var saved = JSON.parse(Nexus.settings());
    if (Object.keys(saved).length) restore(saved);
  } catch (e) {}
}
if (isIOS) send('settings');
setInterval(function () {
  if (document.hidden) return;
  if (isIOS) send('poll');else if (window.Nexus) {
    try {
      var raw = typeof Nexus.poll === 'function' ? Nexus.poll() : Nexus.snapshot();
      if (raw) nexusReceive(JSON.parse(raw));else if (active && lastReceived && slotSnapshotAt && Date.now() - slotSnapshotAt > 500 && !$('slots').classList.contains('stale')) {
        var seen = lastReceived;
        nexusReceive(last);
        lastReceived = seen;
        $('slots').classList.add('stale');
      }
    } catch (e) {
      toast(tr('Telemetry unavailable'));
    }
  }
  if (active && lastReceived && Date.now() - lastReceived > 3000) {
    $('state').textContent = tr('Stale telemetry · check the link');
    $('led').className = '';
  }
}, 100);
window.addEventListener('resize', function () {
  if (innerWidth > innerHeight && innerWidth >= 600) window.scrollTo(0, 0);
  if (active && last.spectrum) {
    drawSpectrum(last);
    drawWaterfall(last);
    drawConstellation(last);
  } else drawIdle();
});
$('mode').textContent = isIOS ? tr('Local USB Ethernet · firmware boots from flash') : tr('Local USB · firmware boots from flash');
drawIdle();
function renderTrace() {
  traceDirty = false;
  var filter = $('traceFilter').value.toLowerCase(),
    rows = $('traceRows');
  while (rows.firstChild) rows.removeChild(rows.firstChild);
  var _iterator6 = _createForOfIteratorHelper(trace.slice().reverse()),
    _step6;
  try {
    for (_iterator6.s(); !(_step6 = _iterator6.n()).done;) {
      var e = _step6.value;
      if (filter && JSON.stringify(e).toLowerCase().indexOf(filter) < 0) continue;
      var _tr = document.createElement('tr');
      if (e.encrypted > 0) _tr.className = 'encrypted';
      var values = [e.seconds.toFixed(3) + ' s', e.tn || '—', e.pdu + (e.encrypted > 0 ? ' 🔒' : ''), [e.address, e.party].filter(Boolean).join(' / ') || '—', e.text || '—'];
      for (var _i9 = 0, _values = values; _i9 < _values.length; _i9++) {
        var v = _values[_i9];
        var td = document.createElement('td');
        td.textContent = v;
        _tr.appendChild(td);
      }
      rows.appendChild(_tr);
      if (rows.children.length >= 500) break;
    }
  } catch (err) {
    _iterator6.e(err);
  } finally {
    _iterator6.f();
  }
  $('traceCount').textContent = trace.length + tr(' messages');
  $('traceInfo').textContent = tr('Relative IQ time at the decode block · up to 500 rows shown / 2,000 retained · ') + traceMissed + tr(' events missed or removed.');
}
$('traceFilter').oninput = renderTrace;
$('tracePause').onclick = function () {
  tracePaused = !tracePaused;
  $('tracePause').textContent = tracePaused ? tr('Resume display') : tr('Pause display');
  if (!tracePaused) renderTrace();
};
$('traceClear').onclick = function () {
  trace = [];
  traceMissed = 0;
  renderTrace();
};
$('traceExport').onclick = function () {
  send('export', {
    format: 'nexus-tetra-trace-v1',
    exportedAt: new Date().toISOString(),
    missed: traceMissed,
    events: trace
  });
  toast(tr('Trace export is ready to save.'));
};
setInterval(function () {
  if (traceDirty && !tracePaused && !document.hidden && $('tracer').classList.contains('active')) renderTrace();
}, 1000);
$('language').onchange = function () {
  window.NexusI18n.apply($('language').value);
  showProfile();
  if (Object.keys(last).length) window.nexusReceive(last);else drawIdle();
  renderTrace();
  $('mode').textContent = tr(isIOS ? 'Local USB Ethernet · firmware boots from flash' : 'Local USB · firmware boots from flash');
  send('save', settings());
};
$('aboutButton').onclick = function () {
  $('about').hidden = false;
  $('aboutBackdrop').hidden = false;
};
$('closeAbout').onclick = function () {
  $('about').hidden = true;
  $('aboutBackdrop').hidden = true;
};
$('frequency').oninput = function () {
  if (!active) drawIdle();
};
$('averaging').onchange = function () {
  spectrumView.key = '';
  if (active && last.spectrum) {
    prepareSpectrum(last);
    drawSpectrum(last);
    drawWaterfall(last);
  }
};
function addVoiceOption(id, value) {
  if (!(typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value) || value < 1 || value > 16777215) return;
  var select = $(id);
  if (Array.prototype.some.call(select.options || select.children, function (o) {
    return Number(o.value) === value;
  })) return;
  if (select.children.length >= 129) {
    var old = Array.prototype.filter.call(select.children, function (o) {
      return Number(o.value) !== 0 && o.value !== select.value;
    })[0];
    if (old) select.removeChild(old);else return;
  }
  var option = document.createElement('option');
  option.value = String(value);
  option.textContent = (id === 'talkgroup' ? 'TG ' : 'ID ') + value;
  select.appendChild(option);
}
function updateMute() {
  var disabled = !$('audio').checked,
    muted = $('muted').checked,
    button = $('audioMute');
  button.textContent = tr(disabled ? 'Enable audio' : muted ? 'Unmute audio' : 'Mute audio');
  button.classList.toggle('muted', muted || disabled);
  button.setAttribute('aria-pressed', muted ? 'true' : 'false');
}
function audioChange() {
  updateMute();
  var c = settings();
  try {
    localStorage.setItem('config', JSON.stringify(c));
  } catch (e) {}
  send('audio', c);
}
function updateVoice(s) {
  var known = Array.isArray(s.knownCalls) ? s.knownCalls : [];
  var _iterator7 = _createForOfIteratorHelper(known),
    _step7;
  try {
    for (_iterator7.s(); !(_step7 = _iterator7.n()).done;) {
      var c = _step7.value;
      addVoiceOption('talkgroup', c.group);
      addVoiceOption('listenId', c.source);
      if (c.commType === 0) addVoiceOption('listenId', c.address);
    }
  } catch (err) {
    _iterator7.e(err);
  } finally {
    _iterator7.f();
  }
  var slots = Array.isArray(s.calls) ? s.calls : [],
    listening = slots.filter(function (c) {
      return c.slot === s.audioSelectedSlot;
    })[0],
    decoded = listening || known.filter(function (c) {
      return c.active && (!s.audioFilterGroup || c.group === s.audioFilterGroup) && (!s.audioFilterId || c.source === s.audioFilterId || c.commType === 0 && c.address === s.audioFilterId);
    }).slice(-1)[0] || slots.filter(function (c) {
      return c.address;
    })[0] || {};
  $('decodedTG').textContent = decoded.group || '—';
  $('decodedID').textContent = decoded.source || '—';
  $('decodedDest').textContent = decoded.address || '—';
  $('decodedVoice').textContent = (s.audioSelectedSlot ? 'TS' + s.audioSelectedSlot : '—') + ' / ' + (decoded.callId >= 0 ? decoded.callId : '—');
  $('callIdentity').textContent = 'TG ' + (decoded.group || '—') + ' · ID ' + (decoded.source || '—') + (s.audioSelectedSlot ? ' · TS' + s.audioSelectedSlot : '');
  var status = !s.running ? 'Audio stopped' : s.audioEnabled === false ? 'Audio decoding disabled' : s.audioMuted ? 'Muted · decoding continues' : decoded.e2e === 1 || decoded.privacy === 2 ? 'Encrypted call · muted' : s.audioOutputAvailable === false ? 'Audio output unavailable' : s.audioSystemMuted ? 'Media stream is muted' : s.audioMediaVolume === 0 ? 'Media volume is 0' : s.audioFocus === false ? 'Audio focus unavailable' : s.audioOutputError < 0 ? 'Audio output error' : s.audioRecent ? 'Clear audio' : s.audioFilterGroup || s.audioFilterId ? 'Waiting for selected TG / ID' : 'Waiting for clear voice';
  var otherCarrier = decoded.carrierHz && s.channelHz && Math.abs(decoded.carrierHz - s.channelHz) > 2500;
  if (status === 'Waiting for clear voice' || status === 'Waiting for selected TG / ID') if (otherCarrier) status = 'Voice on another carrier';
  $('audioStatus').textContent = tr(status) + ' · ' + Number(s.audioSamples || 0).toLocaleString(window.NexusI18n.language === 'ro' ? 'ro-RO' : 'en-US') + ' PCM · CRC ' + (s.voiceCRCOK || 0) + ' / ' + (s.voiceCRCFail || 0) + (s.audioRoute ? ' · ' + tr(s.audioRoute) : '') + (s.audioMediaMax ? ' · VOL ' + s.audioMediaVolume + '/' + s.audioMediaMax : '') + (s.audioOutputDropped ? ' · ' + tr('Output drops') + ' ' + s.audioOutputDropped : '') + (status === 'Voice on another carrier' ? ' · ' + (decoded.carrierHz / 1e6).toFixed(6) + ' MHz' : '') + (Array.isArray(s.voiceCandidates) ? ' · TCH ' + s.voiceCandidates.reduce(function (a, b) {
    return a + b;
  }, 0) + ' / ' + (s.voiceEligible || []).reduce(function (a, b) {
    return a + b;
  }, 0) : '');
  updateMute();
}
$('audioMute').onclick = function () {
  if (!$('audio').checked) {
    $('audio').checked = true;
    $('muted').checked = false;
  } else $('muted').checked = !$('muted').checked;
  audioChange();
};
for (var _i0 = 0, _arr6 = ['talkgroup', 'listenId', 'slot', 'audio']; _i0 < _arr6.length; _i0++) {
  var id = _arr6[_i0];
  $(id).onchange = audioChange;
}
$('state').onclick = function () {
  return toast($('state').textContent);
};
function expandSpectrum(on) {
  document.body.classList.toggle('plotExpanded', on);
  $('spectrumExpand').setAttribute('aria-pressed', String(on));
  $('spectrumExpand').textContent = tr(on ? 'Restore plot' : 'Expand plot');
  if (active && last.spectrum) {
    drawSpectrum(last);
    waterfallKey = '';
    drawWaterfall(last);
  } else drawIdle();
}
$('spectrumExpand').onclick = function () {
  return expandSpectrum(!document.body.classList.contains('plotExpanded'));
};
$('autoReference').onchange = function () {
  spectrumView.reference = null;
  if (active && last.spectrum) {
    drawSpectrum(last);
    drawWaterfall(last);
  }
  send('save', settings());
};
$('rbw').onchange = function () {
  resetSpectrum();
  if (active && last.spectrum) {
    prepareSpectrum(last);
    drawSpectrum(last);
    drawWaterfall(last);
  }
  send('save', settings());
};
