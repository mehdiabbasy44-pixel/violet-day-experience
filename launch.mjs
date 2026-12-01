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

if (hallQuickLook.relList.supports('ar')) {
  hallButton.hidden = true;
  hallQuickLook.hidden = false;
  hallQuickLook.addEventListener('click',() => {
    notice.hidden = fallback.hidden = true;
    hallFallback.textContent = 'گردش تعاملی در طبقات';
    hallFallback.hidden = false;
  });
} else {
  hallButton.disabled = false;
}
hallButton.addEventListener('click',async () => {
  const showAlternative = message => {
    notice.textContent = message;
    notice.hidden = false;
    hallFallback.hidden = false;
  };
  notice.hidden = fallback.hidden = hallFallback.hidden = true;
  if (!navigator.xr) {
    showAlternative('این مرورگر از تشخیص کف با WebXR پشتیبانی نمی‌کند. برای این تجربه از Chrome روی اندروید سازگار استفاده کن.');
    return;
  }
  hallButton.disabled = true;
  hall.hidden = false;
  document.querySelector('#hall-place').hidden = false;
  document.querySelector('#hall-place').disabled = true;
  document.querySelector('#hall-indoor').hidden = true;
  document.querySelector('#hall-status').textContent = 'در حال باز کردن دوربین…';
  let session;
  const restore = () => {
    hall.hidden = true;
    hallButton.disabled = false;
    hallButton.focus();
  };
  try {
    session = await navigator.xr.requestSession('immersive-ar',{
      requiredFeatures:['hit-test','dom-overlay'],
      domOverlay:{root:hall}
    });
    const {startHall} = await import('./portal/portal.mjs');
    await startHall(session,hall,restore);
  } catch (error) {
    console.warn('Violet Day immersive session unavailable',error);
    await session?.end().catch(() => {});
    restore();
    showAlternative(error.name === 'NotAllowedError' ?
      'دسترسی دوربین فعال نشد. مجوز را بررسی کن و دوباره «عمارت» را بزن.' :
      'این دستگاه ورود با دوربین و تشخیص کف را پشتیبانی نمی‌کند.');
  }
});

