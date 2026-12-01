import {productDetails} from './catalog.mjs';

const key='violet-day-language';
let lang='fa';
try{if(localStorage.getItem(key)==='en')lang='en';}catch{}

const english = {
  title:'Violet Day Glasshouse', stage:'3D view',
  canvas:'Violet Day in 3D. Drag to look around. Select a product to see its details.',
  overview:'Glasshouse overview', loading:'Getting the glasshouse ready',
  fallback:'Still view of the glasshouse', viewReference:'View the glasshouse image',
  brand:'Violet Day, glasshouse overview', cart:'Shopping cart', options:'More options',
  fullscreen:'Full screen', exitFullscreen:'Exit full screen',
  fullscreenUnavailable:'Full screen is unavailable in this browser.',
  reference:'Approved glasshouse image', interiors:'Interior designs',
  interiorNote:'Proposed shop interior', viewerNav:'Floor images', hall:'Back to the hall ↗',
  enter:'Enter →', chooseProduct:'Choose a product', waterside:'By the water →',
  returnToStands:'Back to the displays →', chooseShop:'Choose a shop',
  guide:'Glasshouse shops', floors:'Glasshouse floors', chooseFloor:'Choose a floor',
  insideHint:'Select a product to see its details.',
  closeProduct:'Close product', productInfo:'Product information',
  benefits:'Benefits', directions:'Directions', reviews:'Reviews',
  reviewLabel:'Your review of this product', localReview:'On this device only',
  saveReview:'Save review', originalLabel:'Original label ↗', originalPhoto:'Product photo ↗',
  price:'Price', pricePending:'To be announced', reduce:'Decrease quantity',
  increase:'Increase quantity', quantity:'Quantity', add:'Add to cart',
  showCart:'View cart →', closeCart:'Close cart', demoCart:'Demo cart',
  demoNote:'Use this cart to try selecting products.', continue:'Continue exploring →', close:'Close',
  reviewSaved:'Your review was saved on this device.', reviewRemoved:'Review removed.',
  reviewError:'The browser could not save this review.',
  emptyCart:'Your cart is empty.\nExplore products in the glasshouse shops.',
  limit:'You have reached the limit for this product.',
};

const textFields = {
  '.skip':'chooseFloor', '#loading small':'loading', '#failure p':'fallback',
  '#fallback-reference':'viewReference', '#cart-button .tool-label':'cart',
  '#overview':'overview', '#reference':'reference', '#interior':'interiors', '.hall-link':'hall',
  '#enter':'enter', '#shelf-list summary':'chooseProduct', '#floor-panel > p':'guide',
  '#tablet-benefits':'benefits', '#tablet-use':'directions', '#tablet-reviews':'reviews',
  'label[for="tablet-review-text"]':'reviewLabel', '.review-actions small':'localReview',
  '.review-actions button':'saveReview',
  '.tablet-price span:first-child':'price', '.tablet-price span:last-child':'pricePending',
  '#add-to-cart':'add', '#show-cart':'showCart', '#cart-title':'demoCart',
  '.checkout-note':'demoNote', '#continue-shopping':'continue',
};
const ariaFields = {
  '.stage':'stage', '#world':'canvas', '.brand':'brand', '.utility-menu summary':'options',
  '#floor-nav':'floors', '#close-product':'closeProduct', '.tablet-tabs':'productInfo',
  '#product-less':'reduce', '#product-more':'increase', '#product-quantity':'quantity',
  '#close-cart':'closeCart', '#close-viewer':'close', '#viewer-nav':'viewerNav',
};

const fields = [...Object.entries(textFields).map(([selector,id])=>[selector,id,null]),
  ...Object.entries(ariaFields).map(([selector,id])=>[selector,id,'aria-label'])].map(([selector,id,attribute])=>{
    const node=document.querySelector(selector);
    const fa=attribute?node.getAttribute(attribute):node.textContent;
    return {node,id,attribute,fa};
  });

const floorLevels = ['Ground floor','First floor','Second floor','Third floor','Fourth floor'];
const floorNames = ['Shampoo','Hair Masks','Mist & Primer','Face Cleansing','Cream & Lotion'];
const productEnglish = {
  'repair-shampoo': ['Cleanses color-treated hair.', 'Apply to wet hair. Gently massage the scalp and lengths for one to two minutes, then rinse thoroughly.'],
  'rinse-off-hair-mask': ['Care for severely damaged hair.', 'After shampooing, distribute the mask through clean, damp hair, then rinse.'],
  'leave-in-hair-mask': ['Leave-in care for damaged hair.', 'Distribute a small amount evenly through the lengths and ends of damp hair. Style without rinsing.'],
  'hair-mist': ['Adds shine and fragrance to hair.', 'Mist lightly onto dry hair.'],
  'thermo-shield-primer': ['Helps protect hair before heat styling.', 'Shake the bottle. Spray onto damp hair before blow-drying or heat styling and comb through. Leave in.'],
  'wash-foam': ['Cleanses oily, blemish-prone skin.', 'Apply foam to damp skin and gently massage.'],
  'toner': ['Hydrates dry, sensitive skin.', 'Gently sweep the toner over skin with a cotton pad.'],
  'hand-face-cream': ['Moisturizes very dry skin on the hands and face.', 'Apply twice daily to clean skin. Massage into very dry areas until absorbed.'],
  'body-lotion': ['Moisturizes dry skin on the body.', 'Gently massage into clean skin until absorbed.'],
};

export const isEnglish=()=>lang==='en';
export const roomView=(size,scene)=>'./assets/room-views/'+lang+'/'+size+'-'+scene+'.webp';
export const t=(id,fa)=>isEnglish()?english[id]:fa;
export const number=value=>value.toLocaleString(isEnglish()?'en':'fa-IR');
export const volume=ml=>number(ml)+(isEnglish()?' mL':' میلی‌لیتر');
export const productName=product=>isEnglish()?product.en:product.fa;
export const productCopy=id=>isEnglish()
  ? {use:productEnglish[id][0],directions:productEnglish[id][1]}
  : productDetails[id];
export const floorName=floor=>isEnglish()?floorNames[floor.id]:floor.name;
export const floorLevel=floor=>isEnglish()?floorLevels[floor.id]:floor.level;
export const floorLocation=floor=>floorLevel(floor)+(isEnglish()?', ':'، ')+floorName(floor);
export const enterLabel=floor=>isEnglish()?'Enter '+floorName(floor):'ورود به '+floorName(floor);

export function updateFullscreenLabel(){
  const active=!!document.fullscreenElement;
  const text=active?t('exitFullscreen','خروج از تمام‌صفحه'):t('fullscreen','تمام‌صفحه');
  const button=document.getElementById('expand');
  button.textContent=text;
  button.setAttribute('aria-label',text);
}

function renderLanguage(){
  document.documentElement.lang=lang;
  document.documentElement.dir=isEnglish()?'ltr':'rtl';
  document.title=t('title','عمارت ویولت دی | Violet Day');
  for(const {node,id,attribute,fa} of fields){
    if(attribute)node.setAttribute(attribute,t(id,fa));
    else node.textContent=t(id,fa);
  }
  updateFullscreenLabel();
  for(const button of document.querySelectorAll('[data-language-toggle]')){
    button.textContent=isEnglish()?'فارسی':'EN';
    button.lang=isEnglish()?'fa':'en';
    button.setAttribute('aria-label',isEnglish()?'تغییر زبان به فارسی':'Switch language to English');
    button.title=button.getAttribute('aria-label');
  }
}

for(const button of document.querySelectorAll('[data-language-toggle]')){
  button.addEventListener('click',()=>{
    lang=isEnglish()?'fa':'en';
    try{localStorage.setItem(key,lang);}catch{}
    renderLanguage();
    document.dispatchEvent(new Event('violet-languagechange'));
  });
}
renderLanguage();
