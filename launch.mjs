const action = document.querySelector('#scan');
const text = document.querySelector('#scan-text');
const notice = document.querySelector('#entry-error');
const fallback = document.querySelector('#entry-fallback');
const hallButton = document.querySelector('#enter-hall');
const hallQuickLook = document.querySelector('#enter-hall-quicklook');
const hall = document.querySelector('#ar-hall');
const hallFallback = document.querySelector('#hall-fallback');
const caption = document.querySelector('#scan-caption');
const selected = new URLSearchParams(location.search).get('product') === 'hydrasoft';
const actionLabel = selected ? 'نمایش مدل' : 'اسکن QR محصول';
text.textContent = actionLabel;
if (selected) caption.textContent = 'لوسیون بدن هیدراسافت';

action.disabled = false;
action.addEventListener('click', async () => {
  notice.hidden = true;
  fallback.hidden = true;
  hallFallback.hidden = true;
  if (!navigator.mediaDevices?.getUserMedia) {
    notice.textContent = 'برای دسترسی به دوربین، لینک را در Safari یا Chrome باز کنید.';
    notice.hidden = false;
    fallback.hidden = false;
    return;
  }
  action.disabled = true;
  text.textContent = 'در حال باز کردن دوربین…';
  let stream;
  const camera = navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 }, height: { ideal: 720 } },
    audio: false,
  }).then(value => {
    stream = value;
    return value;
  });
  try {
    const [image, { startScanner }] = await Promise.all([camera, import('./experience.mjs')]);
    await startScanner(image, selected);
  } catch (error) {
    camera.then(value => value.getTracks().forEach(track => track.stop()), () => {});
    notice.textContent = error?.name === 'NotAllowedError'
      ? 'برای اسکن، دسترسی به دوربین را در تنظیمات مرورگر فعال کنید.'
      : 'دوربین باز نشد. دوباره تلاش کنید.';
    notice.hidden = false;
    fallback.hidden = false;
  } finally {
    text.textContent = actionLabel;
    if (!stream || document.querySelector('#scanner').hidden) action.disabled = false;
  }
});

const nativeModel=hallQuickLook.relList.supports('ar');
hallButton.disabled=false;
let activeVisit;
hallButton.addEventListener('click',async()=>{
  if(activeVisit) return;
  const visit=new AbortController();
  activeVisit=visit;
  const {signal}=visit;
  let session;
  const restore=()=>{
    if(activeVisit!==visit) return;
    activeVisit=undefined;
    visit.abort();
    hall.hidden=true;
    hallButton.disabled=false;
    hallButton.focus();
    hallQuickLook.hidden=!nativeModel;
    hallFallback.hidden=false;
  };
  const close=()=>{
    if(session) session.end().catch(()=>{});
    restore();
  };
  const fail=error=>{
    if(activeVisit!==visit) return;
    close();
    notice.textContent=error?.name==='NotAllowedError' ?
      'برای قدم زدن، اجازه دوربین و حرکت گوشی را فعال کن.' :
      (nativeModel?'ردیابی اتاق شروع نشد. دوباره امتحان کن یا نمایش عمارت در محیط را بزن.':'ورود با دوربین روی این مرورگر در دسترس نیست. گردش عمارت را می‌توانی باز کنی.');
    notice.hidden=hallFallback.hidden=false;
    hallQuickLook.hidden=!nativeModel;
    console.warn('Violet Day room tracking',error);
  };
  hallButton.disabled=true;
  notice.hidden=fallback.hidden=hallFallback.hidden=hallQuickLook.hidden=true;
  hall.hidden=false;
  document.querySelector('#hall-place').hidden=false;
  document.querySelector('#hall-place').disabled=true;
  document.querySelector('#hall-indoor').hidden=true;
  document.querySelector('#hall-status').textContent='در حال آماده کردن دوربین برای تشخیص کف…';
  document.querySelector('#hall-close').addEventListener('click',close,{signal});
  window.addEventListener('pagehide',close,{signal});
  try{
    if(nativeModel){
      const sensors=[globalThis.DeviceMotionEvent,globalThis.DeviceOrientationEvent];
      const grants=await Promise.all(sensors.filter(sensor=>sensor?.requestPermission)
        .map(sensor=>sensor.requestPermission()));
      if(grants.some(result=>result!=='granted')){
        throw new DOMException('motion permission','NotAllowedError');
      }
      signal.throwIfAborted();
      const {startRoomTracking}=await import('./portal/room-tracking.mjs');
      signal.throwIfAborted();
      await startRoomTracking(hall,signal,fail);
    } else {
      if(!navigator.xr) throw new Error('WebXR unavailable');
      session=await navigator.xr.requestSession('immersive-ar',{
        requiredFeatures:['hit-test','dom-overlay'],domOverlay:{root:hall}
      });
      if(signal.aborted){await session.end();return;}
      session.addEventListener('end',restore,{once:true});
      const {startHall}=await import('./portal/portal.mjs');
      signal.throwIfAborted();
      await startHall(session,hall,restore);
    }
  }catch(error){fail(error);}
});
