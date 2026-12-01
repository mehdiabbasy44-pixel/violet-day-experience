import {products,productDetails} from './catalog.mjs';
import {isEnglish,number,productCopy,productName,roomView,t,volume} from './language.mjs';

const $=id=>document.getElementById(id),key='violet-day-cart-v1';
const byId=new Map(products.map(p=>[p.id,p]));
function productScene(id,size){
  const file=id==='leave-in-hair-mask'?'leave-in':id;
  return roomView(size,file);
}
function clean(value){const items=new Map();if(Array.isArray(value))for(const item of value){if(!item||!byId.has(item.id)||!Number.isFinite(item.qty))continue;const qty=Math.min(99,Math.max(1,Math.trunc(item.qty)));items.set(item.id,Math.min(99,(items.get(item.id)||0)+qty));}return [...items].map(([id,qty])=>({id,qty}));}
export function createShop({context,focusTablet,onChange}){
  const productDialog=$('product-dialog'),cartDialog=$('cart-dialog');
  let cart=[],current=null,quantity=1,trigger=null,reviewStatus=null,productStatus=null,removedProduct=null;
  try{cart=clean(JSON.parse(localStorage.getItem(key)||'[]'));}catch{}
  function persist(){try{localStorage.setItem(key,JSON.stringify(cart));}catch{}badge();}
  function badge(){
    const n=cart.reduce((v,p)=>v+p.qty,0);
    $('cart-count').hidden=!n;
    $('cart-count').textContent=number(n);
    $('cart-button').setAttribute('aria-label',isEnglish()?`Shopping cart, ${number(n)} ${n===1?'item':'items'}`:'سبد خرید، '+number(n)+' محصول');
  }
  function baseState(){return {floor:context().floor,inside:context().inside};}
  function push(overlay,id,instance){const state={...baseState(),violetOverlay:overlay,overlayDepth:(history.state?.overlayDepth??0)+1};if(id){state.productId=id;state.instance=instance;}history.pushState(state,'',overlay==='cart'?'#cart':'#product='+encodeURIComponent(id));}
  function shut(){if(productDialog.open){productDialog.close();focusTablet(false);}if(cartDialog.open)cartDialog.close();onChange();}
  function close(){
    if(cartDialog.open){returnToTable();return;}
    if(history.state?.violetOverlay)history.back();
    else{
      const state=baseState();
      history.replaceState(state,'',state.floor===null?location.pathname+location.search:'#floor='+state.floor);
      shut();trigger?.focus({preventScroll:true});
    }
  }
  function updateQuantity(){ $('product-quantity').textContent=number(quantity);$('product-less').disabled=quantity<=1;$('product-more').disabled=quantity>=99;}
  const tabs=[...$('tablet-details').querySelectorAll('[role=tab]')];
  const reviewKey=()=> 'violet-day-review-'+current;
  function renderReviewStatus(){
    const copy={reviewSaved:'نظرت روی این دستگاه ذخیره شد.',reviewRemoved:'نظر پاک شد.',reviewError:'مرورگر اجازهٔ ذخیرهٔ نظر را نداد.'};
    $('tablet-review-status').textContent=reviewStatus?t(reviewStatus,copy[reviewStatus]):'';
  }
  function renderProductText(){
    for(const size of ['phone','wide']){
      productDialog.style.setProperty('--product-'+size,'url("'+productScene(current,size)+'")');
    }
    const info=productCopy(current),name=productName(byId.get(current));
    $('product-name').textContent=name;
    productDialog.querySelector('.tablet-volume').textContent=volume(productDetails[current].volumeMl);
    $('tablet-benefit-copy').textContent=info.use;
    $('tablet-directions').textContent=info.directions;
    $('product-feedback').textContent=productStatus==='limit'
      ? t('limit','حداکثر تعداد این محصول در سبد است.')
      : productStatus==='added'?(isEnglish()?name+' added to your cart.':name+' به سبد اضافه شد.'):'';
    updateQuantity();
    renderReviewStatus();
  }
  $('tablet-review-form').onsubmit=e=>{
    e.preventDefault();
    const review=$('tablet-review-text').value.trim();
    try{
      if(review)localStorage.setItem(reviewKey(),review);
      else localStorage.removeItem(reviewKey());
      reviewStatus=review?'reviewSaved':'reviewRemoved';
    }catch{reviewStatus='reviewError';}
    renderReviewStatus();
  };
  function selectTab(active){
    for(const tab of tabs){
      const selected=tab===active;
      tab.setAttribute('aria-selected',String(selected));
      tab.tabIndex=selected?0:-1;
      $(tab.getAttribute('aria-controls')).hidden=!selected;
    }
  }
  tabs.forEach((tab,index)=>{
    tab.onclick=()=>selectTab(tab);
    tab.onkeydown=e=>{
      let next;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        const shift=(e.key==='ArrowRight')===isEnglish()?1:-1;
        next=(index+tabs.length+shift)%tabs.length;
      }
      else if(e.key==='Home')next=0;
      else if(e.key==='End')next=tabs.length-1;
      else return;
      e.preventDefault();selectTab(tabs[next]);tabs[next].focus();
    };
  });
  function openProduct(id,from,pushHistory=true,instance=null){
    const p=byId.get(id);
    if(!p)return false;
    shut();
    current=id;quantity=1;reviewStatus=productStatus=null;
    if(from&&!from.closest('dialog'))trigger=from;
    renderProductText();
    try{$('tablet-review-text').value=localStorage.getItem(reviewKey())||'';}catch{$('tablet-review-text').value='';}
    selectTab(tabs[0]);
    if(pushHistory)push('product',id,instance);
    productDialog.showModal();
    productDialog.querySelector('.product-copy').scrollTop=0;
    focusTablet(id,instance);onChange();return true;
  }
  function adjust(id,delta){const item=cart.find(p=>p.id===id);if(!item)return;item.qty=Math.min(99,Math.max(1,item.qty+delta));persist();renderCart();}
  function renderRemovedStatus(){
    const name=removedProduct&&productName(removedProduct);
    $('cart-status').textContent=name?(isEnglish()?name+' removed from your cart.':name+' از سبد حذف شد'):'';
  }
  function renderCart(){
    const host=$('cart-items'),n=cart.reduce((v,p)=>v+p.qty,0);
    host.replaceChildren();
    const summary=isEnglish()?`${number(cart.length)} ${cart.length===1?'product':'products'}, ${number(n)} ${n===1?'item':'items'}`:number(cart.length)+' نوع محصول، '+number(n)+' عدد';
    $('cart-summary').textContent=n?summary:'';
    $('cart-footer').hidden=!n;
    renderRemovedStatus();
    if(!n){const empty=document.createElement('p');empty.className='empty-cart';empty.textContent=t('emptyCart','سبدت هنوز خالی است.\nمحصولات را در فروشگاه‌های عمارت ببین.');host.append(empty);return;}
    for(const item of cart){const p=byId.get(item.id),title=productName(p),info=productDetails[item.id],row=document.createElement('article');row.className='cart-item';row.dataset.cartProduct=p.id;
      const image=document.createElement('img');image.className='cart-thumb';image.src=productScene(p.id,'phone');image.alt='';
      const copy=document.createElement('div'),name=document.createElement('button');name.type='button';name.className='cart-product';name.textContent=title;name.onclick=()=>openProduct(p.id,name);
      const meta=document.createElement('p');meta.className='cart-meta';meta.textContent=volume(info.volumeMl);
      const controls=document.createElement('div');controls.className='cart-row';const qty=document.createElement('div');qty.className='quantity';
      for(const delta of [-1,1]){const button=document.createElement('button');button.type='button';button.textContent=delta===1?'+':'−';const action=delta===1?t('increase','افزایش تعداد'):t('reduce','کاهش تعداد');button.setAttribute('aria-label',action+(isEnglish()?' of ':' ')+title);button.disabled=delta===1?item.qty===99:item.qty===1;button.onclick=()=>{adjust(p.id,delta);const fresh=host.querySelector('[data-cart-product="'+p.id+'"] .quantity button'+(delta===1?':last-child':':first-child'));fresh?.focus({preventScroll:true});};qty.append(button);if(delta===-1){const output=document.createElement('output');output.textContent=number(item.qty);qty.append(output);}}
      const remove=document.createElement('button');remove.className='remove-item';remove.type='button';remove.textContent=isEnglish()?'Remove':'حذف';remove.setAttribute('aria-label',remove.textContent+' '+title);remove.onclick=()=>{cart=cart.filter(x=>x.id!==p.id);removedProduct=p;persist();renderCart();(host.querySelector('.cart-product')||$('continue-shopping')).focus({preventScroll:true});};controls.append(qty,remove);copy.append(name,meta,controls);row.append(image,copy);host.append(row);
    }
  }
  function openCart(from,pushHistory=true){if(from&&!from.closest('dialog'))trigger=from;shut();if(pushHistory)push('cart');removedProduct=null;renderCart();cartDialog.showModal();onChange();}
  $('product-less').onclick=()=>{quantity=Math.max(1,quantity-1);updateQuantity();};$('product-more').onclick=()=>{quantity=Math.min(99,quantity+1);updateQuantity();};
  $('add-to-cart').onclick=()=>{if(!current)return;const item=cart.find(p=>p.id===current),before=item?.qty||0;if(item)item.qty=Math.min(99,item.qty+quantity);else cart.push({id:current,qty:quantity});persist();productStatus=before===99?'limit':'added';renderProductText();};
  function returnToTable(){
    trigger=$('cart-button');
    if(history.state?.overlayDepth){history.go(-history.state.overlayDepth);return;}
    const state=baseState();
    history.replaceState(state,'',state.floor===null?location.pathname+location.search:'#floor='+state.floor);
    shut();trigger.focus({preventScroll:true});
  }
  $('cart-button').onclick=()=>openCart($('cart-button'));
  $('show-cart').onclick=()=>openCart($('show-cart'));
  $('continue-shopping').onclick=returnToTable;
  for(const [dialog,id] of [[productDialog,'close-product'],[cartDialog,'close-cart']]){$(id).onclick=close;dialog.oncancel=e=>{e.preventDefault();close();};dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}};}
  window.addEventListener('popstate',e=>{if(e.state?.violetOverlay==='product'){openProduct(e.state.productId,null,false,e.state.instance);}else if(e.state?.violetOverlay==='cart'){openCart(null,false);}else{shut();if(trigger?.isConnected)trigger.focus({preventScroll:true});else $('cart-button').focus({preventScroll:true});}});
  window.addEventListener('storage',e=>{if(e.key!==key)return;try{cart=clean(JSON.parse(e.newValue||'[]'));}catch{cart=[];}badge();if(cartDialog.open)renderCart();});
  document.addEventListener('violet-languagechange',()=>{
    badge();
    if(productDialog.open)renderProductText();
    if(cartDialog.open)renderCart();
  });
  badge();
  return {openProduct,openCart,isOpen:()=>productDialog.open||cartDialog.open,restore(){const state=history.state;const id=location.hash.match(/^#product=(.+)$/)?.[1];
    if(!state?.violetOverlay && (id||location.hash==='#cart')){
      const cartLink=location.hash==='#cart',base=baseState();
      let pid;try{pid=id&&decodeURIComponent(id);}catch{return;}
      if(!cartLink&&!byId.has(pid))return;
      history.replaceState(base,'',base.floor===null?location.pathname+location.search:'#floor='+base.floor);
      if(cartLink)openCart(null);else openProduct(pid,null);
      return;
    }
    if(state?.violetOverlay==='cart'||location.hash==='#cart')openCart(null,false);else if(state?.violetOverlay==='product'||id){let decoded;try{decoded=decodeURIComponent(id||state.productId);}catch{return;}openProduct(decoded,null,false,state?.instance);}},diagnostics:()=>({cart:cart.map(x=>({...x})),current})};
}
