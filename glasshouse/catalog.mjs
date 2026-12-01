export const products = [
  {id:'repair-shampoo', fa:'شامپوی ترمیم‌کننده', en:'Repair Shampoo', kind:'pump', photo:'5960987859357470778.jpg'},
  {id:'rinse-off-hair-mask', fa:'ماسک موی با آبکشی', en:'Hair Mask', kind:'jar', photo:'5960987859357470788.jpg'},
  {id:'leave-in-hair-mask', fa:'ماسک موی بدون آبکشی', en:'Leave-in Hair Mask', kind:'pump', photo:'5960987859357470776.jpg'},
  {id:'hair-mist', fa:'میست مو', en:'Hair Mist', kind:'mist', photo:'5960987859357470793.jpg'},
  {id:'thermo-shield-primer', fa:'پرایمر محافظ حرارت', en:'Thermo-shield Primer', kind:'trigger', photo:'5960987859357470781.jpg'},
  {id:'wash-foam', fa:'فوم شست‌وشو', en:'Wash Foam', kind:'foam', photo:'5960987859357470784.jpg'},
  {id:'toner', fa:'تونر', en:'Toner', kind:'toner', photo:'5960987859357470796.jpg'},
  {id:'hand-face-cream', fa:'کرم دست و صورت', en:'Hand & Face Cream', kind:'square', photo:'5960987859357470798.jpg'},
  {id:'body-lotion', fa:'لوسیون بدن', en:'Body Lotion', kind:'pump', photo:'5960987859357470791.jpg'},
];
export const floors = [
  {id:0, name:'شامپوی مو', level:'همکف', en:'SHAMPOO', y:0, products:[0], interior:'Violet-Day-Floor-00-Shampoo-v01.png'},
  {id:1, name:'ماسک‌های مو', level:'طبقهٔ اول', en:'HAIR MASKS', y:3.05, products:[1,2], interior:'Violet-Day-Floor-01-Hair-Masks-v01.png'},
  {id:2, name:'میست و پرایمر مو', level:'طبقهٔ دوم', en:'MIST & PRIMER', y:6.1, products:[3,4], interior:'Violet-Day-Floor-02-Mist-Primer-v01.png'},
  {id:3, name:'پاک‌سازی پوست', level:'طبقهٔ سوم', en:'FACE CLEANSING', y:9.15, products:[5,6], interior:'Violet-Day-Floor-03-Face-Cleansing-v01.png'},
  {id:4, name:'کرم و لوسیون', level:'طبقهٔ چهارم', en:'CREAM & LOTION', y:12.2, products:[7,8], interior:'Violet-Day-Floor-04-Cream-Lotion-v01.png'},
];
export const delivery = '../../06_delivery/Subbrand-Books-Night-v01/04-Violet-Day/';
export const approvedImage = delivery+'Glasshouse-Product-Adaptation-v01/Violet-Day-Glasshouse-Product-Floors-v01.png';
export const sourcePhoto = product => '../../01_sources/arshidanewdata-2026-10-20/'+product.photo;
export const productDetails = {
  'repair-shampoo': {category:'مراقبت از مو',volumeMl:500,use:'شست‌وشوی موی رنگ‌شده',directions:'روی موی خیس بزنید. پوست سر و ساقه‌ها را یک تا دو دقیقه آرام ماساژ دهید، سپس کاملاً آبکشی کنید.',format:'بطری پمپ‌دار',description:'شامپو ترمیم‌کنندهٔ ویولت دی در بطری پمپ‌دار.',labelSource:'5960987859357470777.jpg'},
  'rinse-off-hair-mask': {category:'مراقبت از مو',volumeMl:500,use:'مراقبت از موی به‌شدت آسیب‌دیده',directions:'پس از شامپو، ماسک را روی موی تمیز و نم‌دار پخش کنید و سپس آبکشی کنید.',format:'ظرف کاسه‌ای',description:'ماسک موی آبکشی ویولت دی در ظرف کاسه‌ای.',labelSource:'5960987859357470786.jpg'},
  'leave-in-hair-mask': {category:'مراقبت از مو',volumeMl:300,use:'مراقبت بدون آبکشی از موی آسیب‌دیده',directions:'مقدار کمی از ماسک را یکنواخت روی ساقه و نوک موی نم‌دار پخش کنید. بدون آبکشی به مو حالت دهید.',format:'بطری پمپ‌دار',description:'ماسک موی بدون آبکشی ویولت دی در بطری پمپ‌دار.',labelSource:'5960987859357470775.jpg'},
  'hair-mist': {category:'مراقبت از مو',volumeMl:250,use:'برای درخشندگی و خوش‌بو شدن مو',directions:'میست را به‌آرامی روی موی خشک اسپری کنید.',format:'بطری اسپری',description:'میست موی ویولت دی با بسته‌بندی اسپری.',labelSource:'5960987859357470792.jpg'},
  'thermo-shield-primer': {category:'مراقبت از مو',volumeMl:300,use:'محافظت از مو پیش از حالت‌دهی با حرارت',directions:'بطری را تکان دهید. پیش از سشوار یا حالت‌دهی حرارتی، روی موی نم‌دار اسپری کنید و با شانه پخش کنید. آبکشی لازم نیست.',format:'بطری اسپری ماشه‌ای',description:'پرایمر محافظ حرارت ویولت دی با اسپری ماشه‌ای.',labelSource:'5960987859357470780.jpg'},
  'wash-foam': {category:'پاکسازی پوست',volumeMl:200,use:'شست‌وشوی پوست چرب و مستعد جوش',directions:'فوم را روی پوست مرطوب بزنید و به‌آرامی ماساژ دهید.',format:'بطری فوم‌ساز',description:'فوم شست‌وشوی ویولت دی در بطری فوم‌ساز.',labelSource:'5960987859357470783.jpg'},
  'toner': {category:'پاکسازی پوست',volumeMl:250,use:'آبرسانی به پوست خشک و حساس',directions:'تونر را با پد پنبه‌ای به‌آرامی روی پوست بکشید.',format:'بطری',description:'تونر ویولت دی در بطری ۲۵۰ میلی‌لیتری.',labelSource:'5960987859357470795.jpg'},
  'hand-face-cream': {category:'مراقبت از پوست و بدن',volumeMl:250,use:'مرطوب‌کردن پوست خیلی خشکِ دست و صورت',directions:'روزی دو بار روی پوست تمیز بزنید. نواحی بسیار خشک را تا جذب کرم ماساژ دهید.',format:'بطری پمپ‌دار',description:'کرم دست و صورت ویولت دی در بطری پمپ‌دار.',labelSource:'5960987859357470797.jpg'},
  'body-lotion': {category:'مراقبت از پوست و بدن',volumeMl:300,use:'مرطوب‌کردن پوست خشکِ بدن',directions:'لوسیون را روی پوست تمیز بدن به‌آرامی ماساژ دهید تا جذب شود.',format:'بطری پمپ‌دار',description:'لوسیون بدن ویولت دی در بطری پمپ‌دار.',labelSource:'5960987859357470790.jpg'},
};
