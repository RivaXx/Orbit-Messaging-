/* Refraction affects backdrop pixels only: labels and controls stay sharp. */
(() => {
 const NS = 'http://www.w3.org/2000/svg';
 const svg = document.createElementNS(NS, 'svg');
 svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
 svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:fixed;pointer-events:none;overflow:hidden';
 svg.innerHTML = '<defs><filter id="orbit-water-refraction" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.022" numOctaves="1" seed="8" result="waves"/><feDisplacementMap in="SourceGraphic" in2="waves" scale="30" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
 document.body.prepend(svg);
 const noise = svg.querySelector('feTurbulence'), displacement = svg.querySelector('feDisplacementMap');
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 // WebKit versions that reject SVG backdrop references retain ordinary glass.
 const safari = /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent);
 const canRefract = !safari && CSS.supports('backdrop-filter', 'url("#orbit-water-refraction")');
 let intensity = 0, speed = 50, frame = 0, until = 0, last = 0, scrollTimer = 0, scrolling = false, quality = 'balanced', lastScale = null;
 function preference(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw === null ? fallback : Number(raw); } catch (_) { return fallback; }
 }
 function refresh() {
  const enabled = preference('orbit_pref_glass_enabled', 1) !== 0;
  try { quality = localStorage.getItem('orbit_pref_glass_quality') || (window.OrbitDevice ? 'fast' : 'balanced'); } catch (_) {}
  if (!['balanced','full','fast'].includes(quality)) quality = 'balanced';
  const requested=quality;quality=window.OrbitRender?.effective(quality)||quality;
  const refract = canRefract && quality === 'full';
  intensity = Math.max(0, Math.min(100, preference('orbit_pref_refraction', 55) || 0));
  speed = Math.max(0, Math.min(100, preference('orbit_pref_glass_speed', 50) || 0));
  const saturation = Math.max(0, Math.min(200, preference('orbit_pref_glass_saturation', 155) || 0));
  const highlight = Math.max(0, Math.min(100, preference('orbit_pref_glass_highlight', 55) || 0));
  const blur = Math.max(0, Math.min(45, preference('orbit_pref_blur', 12) || 0));
  const tint = Math.max(0, Math.min(100, preference('orbit_pref_opacity', 50) || 0));
  const root = document.documentElement;
  root.style.setProperty('--liquid-refraction-filter', intensity && refract ? 'url("#orbit-water-refraction")' : '');
  const boundedBlur=Math.min(blur,quality==='fast'?3:quality==='balanced'?8:12);
  root.style.setProperty('--liquid-surface-blur', `${boundedBlur}px`);
  root.style.setProperty('--liquid-tint-alpha', String(tint / 100));
  root.style.setProperty('--liquid-highlight-alpha', String(highlight / 100));
  root.style.setProperty('--liquid-saturation', `${saturation}%`);
  root.style.setProperty('--liquid-backdrop', quality==='fast'?'none':`blur(${boundedBlur}px) saturate(${Math.min(saturation,170)}%)`);
  root.style.setProperty('--liquid-preview-backdrop', quality==='fast'?'none':`${intensity && refract ? 'url("#orbit-water-refraction") ' : ''}blur(${boundedBlur}px) saturate(${saturation}%)`);
  if (lastScale !== intensity * 0.75) { lastScale = intensity * 0.75; displacement.setAttribute('scale', String(lastScale)); }
  document.body.classList.toggle('orbit-glass-enabled', enabled);
  document.body.classList.toggle('orbit-water-glass', enabled && intensity > 0 && refract);
  document.body.classList.toggle('orbit-glass-full', quality === 'full');
  document.body.classList.toggle('orbit-battery-saver', quality === 'fast');
  document.body.classList.toggle('orbit-glass-fast', intensity === 0 && blur === 0);
  const toggle = document.getElementById('glass-enabled');
  if (toggle) toggle.checked = enabled;
  const qualityInput = document.getElementById('glass-quality');
  if (qualityInput) qualityInput.value = requested;
  const status=document.getElementById('glass-render-status');if(status)status.textContent=requested!==quality?'Lighter rendering is active to keep this device responsive. Your appearance choices are saved.':'Glass is shared by the main panels. Animated refraction runs only in this preview.';
  for (const [name, value] of Object.entries({speed, saturation, highlight})) {
   const input = document.getElementById(`glass-${name}`), label = document.getElementById(`glass-${name}-value`);
   if (input) input.value = String(value);
   if (label) label.textContent = name === 'speed' && value === 0 ? 'Still' : `${value}%`;
  }
  if (!enabled || !intensity || !speed || reduced.matches || quality !== 'full' || window.OrbitRender?.state.background) { cancelAnimationFrame(frame); frame = 0; }
 }
 function animate(now) {
  frame = 0;
  if (document.hidden || reduced.matches || !intensity || !speed || !canRefract || quality !== 'full' || scrolling || !document.body.classList.contains('orbit-glass-enabled')) return;
  if (now - last >= 80) {
   last = now;
   const time = now * speed / 50;
   noise.setAttribute('baseFrequency', `${0.012 + Math.sin(time / 1700) * 0.002} ${0.022 + Math.cos(time / 2100) * 0.003}`);
  }
  if (now < until) frame = requestAnimationFrame(animate);
 }
 function wake(event) {
  if(!event?.target?.closest?.('.orbit-liquid-preview-lens')||!document.getElementById('modal-settings')?.classList.contains('active'))return;
  if (document.hidden || reduced.matches || !intensity || !speed || !canRefract || quality !== 'full' || scrolling || !document.body.classList.contains('orbit-glass-enabled')) return;
  until = performance.now() + 350;
  if (!frame) frame = requestAnimationFrame(animate);
 }
 window.refreshOrbitLiquidGlass = refresh;
 window.setOrbitGlassQuality = value => {
  if (!['balanced','full','fast'].includes(value)) return;
  try { localStorage.setItem('orbit_pref_glass_quality', value); } catch (_) {}
  refresh();
 };
 window.setOrbitGlassControl = (name, value) => {
  const limits = {enabled:1, speed:100, saturation:200, highlight:100};
  if (!(name in limits)) return;
  const amount = Math.max(0, Math.min(limits[name], Number(value) || 0));
  try { localStorage.setItem(`orbit_pref_glass_${name}`, String(amount)); localStorage.removeItem('orbit_pref_glass_preset'); } catch (_) {}
  refresh();
 };
 document.addEventListener('pointermove', wake, {passive:true});
 // Shared SVG noise can invalidate every glass surface at once. Keep it static
 // by default. Pause noise animation during scroll without changing the glass.
 document.addEventListener('scroll', () => {
  if (!document.body.classList.contains('orbit-glass-enabled')) return;
  scrolling = true;
  cancelAnimationFrame(frame); frame = 0;
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => { scrolling = false; }, 180);
 }, {capture:true,passive:true});
 document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else refresh();
 });
 reduced.addEventListener('change', refresh);
 window.addEventListener('storage', event => { if (event.key?.startsWith('orbit_pref_')) refresh(); });
 refresh();
})();

// CSS handles button press feedback; no per-button spring loops or pointer capture.
(() => {
 document.querySelectorAll('.chat-circle-action-btn,.chat-nav-bar .glass-icon-btn').forEach(el=>el.classList.add('spring-control'));
 const screen=document.getElementById('screen-chat');if(!screen)return;
 const header=screen.querySelector('.chat-nav-bar'),composer=screen.querySelector('.chat-input-bar');let top=0,bottom=0;
 const measure=()=>{const h=header?.offsetHeight||0,b=composer?.offsetHeight||0;if(h&&h!==top){top=h;screen.style.setProperty('--chrome-top',h+'px');}if(b&&b!==bottom){bottom=b;screen.style.setProperty('--chrome-bottom',b+'px');}};
 if(window.ResizeObserver){const observer=new ResizeObserver(measure);if(header)observer.observe(header);if(composer)observer.observe(composer);}measure();
})();
