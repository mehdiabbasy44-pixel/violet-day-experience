const action = document.querySelector('#scan');
const text = document.querySelector('#scan-text');
const notice = document.querySelector('#entry-error');
const fallback = document.querySelector('#entry-fallback');
const caption = document.querySelector('#scan-caption');
const selected = new URLSearchParams(location.search).get('product') === 'hydrasoft';
const actionLabel = selected ? 'نمایش مدل' : 'اسکن QR محصول';
text.textContent = actionLabel;
if (selected) caption.textContent = 'لوسیون بدن هیدراسافت';

action.disabled = false;
action.addEventListener('click', async () => {
  notice.hidden = true;
  fallback.hidden = true;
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

