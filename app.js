'use strict';
const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString('ko-KR'),won=n=>fmt(n)+'원',norm=s=>String(s).toLowerCase().replace(/[\s-]/g,'');
let data=[],basket={},rate=75,tradeType='buy';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)??JSON.stringify(d))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const validRate=n=>Number.isInteger(n)&&n>=1&&n<=100;
basket=read('ucg-basket-v1',{});if(typeof basket!=='object'||Array.isArray(basket))basket={};
let settings=read('ucg-price-settings-v1',{});if(validRate(settings.rate))rate=settings.rate;if(settings.type==='sell')tradeType='sell';
const grade=c=>[c.rarity,c.parallel].filter(Boolean).join(' · ');
const boxes={BP01:['지구의 수호자들',157],BP02:['몰아치는 홍과 청',146],BP03:['복수와 어둠의 윤회',143],BP04:['희망과 빛의 각성',147],BP05:['용기의 여명',149],BP06:['굉음의 검과 기갑의 맹우',144],BP07:['대괴수 대진격',144],BP08:['인연, 하나될 때',153],BP09:['왔다! 우리들의',151],EXB01:['꿈의 UNION',146],EXD02:['SSSS.GRIDMAN',null]};
const key=c=>String(c.id??(c.parallel?c.number+'|'+c.rarity+'|'+c.parallel:c.number));
const unit=c=>Math.round(c.yen*10*rate/100);
const esc=s=>String(s).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const persist=()=>save('ucg-basket-v1',basket);
const persistSettings=()=>save('ucg-price-settings-v1',{rate,type:tradeType});
let toastTimer;function toast(msg){$('toast').textContent=msg;$('toast').classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.add('hidden'),3000)}
function render(){
 const box=$('set').value,info=boxes[box],cov=$('boxCoverage');cov.hidden=!box||!info;if(box&&info){const count=data.filter(c=>c.set===box).length;cov.textContent=info[1]?box+' · '+info[0]+' | 확인된 상품 '+count+'개 · 원본 색인 목록 '+info[1]+'개(특가·중복 포함) · 전체 수집 아님':box+' · 기존 확인 데이터 '+count+'개';}
 const rows=data.filter(c=>(!$('set').value||c.set===$('set').value)&&(!$('rarity').value||c.rarity===$('rarity').value)&&(!$('stock').checked||c.stock===true)&&norm([c.name,c.ja,c.number,grade(c),c.set,c.searchAliases||''].join(' ')).includes(norm($('query').value)));
 rows.sort((a,b)=>$('sort').value==='asc'?a.yen-b.yen:$('sort').value==='desc'?b.yen-a.yen:a.set.localeCompare(b.set)||a.number.localeCompare(b.number)||grade(a).localeCompare(grade(b)));
 $('count').textContent=`검색 결과 ${rows.length}개 / 수집 ${data.length}개`;
 $('cards').innerHTML=rows.length?rows.map(c=>`<article class="card"><div class="card-icon" aria-hidden="true"><strong>${esc(c.rarity)}</strong><span>${esc(c.set)}</span></div><div><div class="name">${esc(c.name)}</div><div class="meta">${esc(c.number)} · ${esc(grade(c))} · ${c.stock===false?'<span class="sold">색인상 품절</span>':c.stock===true?'색인상 판매 중':'재고 미확인'}</div><div class="meta">${esc(c.index)}</div></div><div class="card-price"><div style="text-align:right"><div class="price">${won(unit(c))}</div><div class="yen">일반가 ¥${fmt(c.yen)}</div></div><div class="actions"><a href="${esc(c.url)}" target="_blank" rel="noopener">출처</a><button data-copy="${esc(key(c))}" aria-label="${esc(c.name)} 시세 복사">복사</button><button class="add" data-add="${esc(key(c))}">+ 추가</button></div></div></article>`).join(''):'<div class="empty" style="padding:48px">검색 결과가 없습니다.</div>';
}
function basketRows(){return data.filter(c=>Number.isInteger(basket[key(c)])&&basket[key(c)]>0)}
function basketText(){
 const rows=basketRows();if(!rows.length)return '';
 return [...rows.map(c=>`${grade(c)} / ${c.name} / ${won(unit(c))}${basket[key(c)]>1?' × '+basket[key(c)]+'장':''}`),'',tradeType==='sell'?'판매합니다':'구매합니다'].join('\n');
}
function drawBasket(){
 const rows=basketRows(),n=rows.reduce((s,c)=>s+basket[key(c)],0),sumYen=rows.reduce((s,c)=>s+c.yen*basket[key(c)],0),sum=rows.reduce((s,c)=>s+unit(c)*basket[key(c)],0);
 $('basketItems').innerHTML=rows.length?rows.map(c=>`<div class="basket-item"><div class="top"><span>${esc(c.name)} <small>${esc(grade(c))}</small></span><button style="background:none;color:#65758a" data-remove="${esc(key(c))}" aria-label="삭제">×</button></div><div class="meta">${esc(c.number)} · ¥${fmt(c.yen)} · ${won(unit(c))}/장</div><div class="quantity"><div><button data-minus="${esc(key(c))}" aria-label="수량 감소">−</button><b>${basket[key(c)]}</b><button data-add="${esc(key(c))}" aria-label="수량 증가">+</button></div><span>${won(unit(c)*basket[key(c)])}</span></div></div>`).join(''):'<div class="empty">검색 결과에서 카드를 추가하세요.</div>';
 $('navCount').textContent=n;$('qty').textContent=`(${n}장 · ${rate}%)`;$('total').textContent=won(sum);$('totalYen').textContent=`일반가 합계 ¥${fmt(sumYen)}`;
 $('postPreview').value=basketText();$('copy').disabled=$('share').disabled=!rows.length;
 $('buyType').setAttribute('aria-pressed',String(tradeType==='buy'));$('sellType').setAttribute('aria-pressed',String(tradeType==='sell'));persist();
}
function updateManual(){const v=$('manualPrice').value,n=Number(v);$('manualResult').textContent=v!==''&&Number.isSafeInteger(n)&&n>=0?won(Math.round(n*10*rate/100)):'—'}
function setRate(n){if(!validRate(n))return;rate=n;$('rate').value=rate;$('rate').removeAttribute('aria-invalid');$('rateError').hidden=true;document.querySelectorAll('[data-rate]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.rate)===rate)));persistSettings();render();drawBasket();updateManual()}
function setType(type){tradeType=type;persistSettings();drawBasket()}
async function copy(text){if(!text)return;try{await navigator.clipboard.writeText(text);toast('게시글을 복사했습니다.')}catch{const input=document.createElement('textarea');input.value=text;document.body.append(input);input.select();try{if(document.execCommand('copy'))toast('복사했습니다.');else toast('복사할 수 없습니다.')}catch{toast('복사할 수 없습니다.')}input.remove()}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.rate){setRate(Number(b.dataset.rate));return}const card=data.find(c=>[b.dataset.add,b.dataset.minus,b.dataset.remove,b.dataset.copy].includes(key(c)));if(!card)return;const id=key(card);if(b.dataset.add){basket[id]=(basket[id]||0)+1;drawBasket();toast('거래 목록에 추가했습니다.')}if(b.dataset.minus){basket[id]=Math.max(0,(basket[id]||0)-1);drawBasket()}if(b.dataset.remove){delete basket[id];drawBasket()}if(b.dataset.copy)copy(`${grade(card)} / ${card.name} / ${won(unit(card))}`)});
['query','set','rarity','sort','stock'].forEach(id=>$(id).addEventListener(id==='query'?'input':'change',render));
$('rate').addEventListener('input',()=>{const n=$('rate').valueAsNumber;if(validRate(n)){setRate(n)}else{$('rate').setAttribute('aria-invalid','true');$('rateError').hidden=false}});
$('rate').addEventListener('blur',()=>{if(!validRate($('rate').valueAsNumber)){ $('rate').value=rate;$('rate').removeAttribute('aria-invalid');$('rateError').hidden=true; }});
$('buyType').onclick=()=>setType('buy');$('sellType').onclick=()=>setType('sell');
$('clear').onclick=()=>{basket={};drawBasket()};$('copy').onclick=()=>copy(basketText());
$('share').onclick=async()=>{const text=basketText();if(!text)return;if(navigator.share){try{await navigator.share({title:tradeType==='sell'?'울트라맨 카드 판매':'울트라맨 카드 구매',text});return}catch(e){if(e.name==='AbortError')return}}copy(text)};
$('manualPrice').oninput=updateManual;
setRate(rate);
fetch('cards.json?v=4').then(r=>{if(!r.ok)throw Error('data');return r.json()}).then(rows=>{data=rows;const select=$('rarity');select.replaceChildren(new Option('전체 레어도',''));for(const g of [...new Set(data.map(c=>c.rarity))].sort())select.add(new Option(g,g));const boxSelect=$('set');boxSelect.replaceChildren(new Option('전체 수록 박스',''));for(const code of [...new Set(data.map(c=>c.set))].sort()){const count=data.filter(c=>c.set===code).length;boxSelect.add(new Option(code+' · '+(boxes[code]?.[0]||code)+' ('+count+')',code))}render();drawBasket()}).catch(()=>{$('count').textContent='가격 데이터 로딩 실패';$('cards').textContent='데이터를 불러올 수 없습니다.'});
