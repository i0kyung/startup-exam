(function(){
const LS = {
  get(k,d){ try{ const v = localStorage.getItem(k); return v==null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = s => esc(s).replace(/==(.+?)==/g,'<mark class="hl">$1</mark>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const plain = s => String(s).replace(/==|\*\*/g,'');
const pg = p => p ? `<span class="pg">p.${esc(p)}</span>` : '';
const CIRC = ['①','②','③','④'];

/* 번호 부여 */
const ITEMS = {};
Object.keys(NOTES).forEach(part => {
  let n = 0; ITEMS[part] = [];
  NOTES[part].forEach((tp, ti) => tp.subs.forEach(sb => sb.items.forEach(it => {
    n++; it.id = part + '-' + String(n).padStart(2,'0'); it.part = part; it.topic = ti;
    ITEMS[part].push(it);
  })));
});
const ALL_ITEMS = Object.values(ITEMS).flat();

let checked = new Set(LS.get('ske_check', []));
let wrong = new Set(LS.get('ske_wrong', []));
const S = { part: LS.get('ske_part','03'), view: LS.get('ske_view','map'), fcFilter:'all' };

const app = document.getElementById('app');
const tip = document.getElementById('tip');

function saveChecks(){ LS.set('ske_check',[...checked]); updateProgress(); }
function updateProgress(){
  const tot = ALL_ITEMS.length, c = ALL_ITEMS.filter(i => checked.has(i.id)).length;
  document.getElementById('pbar').style.width = (tot ? c/tot*100 : 0) + '%';
  document.getElementById('ptext').textContent = c + '/' + tot;
}

/* 파트 탭 */
function drawParts(){
  const el = document.getElementById('parts');
  const tabs = [['03','창업준비'],['04','계획·아이템'],['05','형태·프랜차이즈'],['mock','모의고사 50']];
  el.innerHTML = tabs.map(([k,l]) => `<button class="${S.part===k?'on':''}" data-p="${k}">${k==='mock'?'':'<b>'+k+'</b>'}${l}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => { S.part = b.dataset.p; LS.set('ske_part',S.part); Z=null; render(); window.scrollTo({top:0}); });
}

const VIEWS = [['map','마인드맵'],['notes','암기노트'],['cmp','헷갈림 비교'],['cards','낱말카드'],['quiz','문제풀이']];

function render(){
  drawParts();
  if (S.part === 'mock') return renderMock();
  const P = PARTS[S.part];
  let h = `<div class="ptitle"><h2><span>${S.part}</span> ${esc(P.title)}</h2><span class="pg">${esc(P.range)}</span></div>`;
  h += `<div class="views">${VIEWS.map(([k,l]) => `<button class="${S.view===k?'on':''}" data-v="${k}">${l}</button>`).join('')}</div>`;
  h += '<div id="view"></div>';
  app.innerHTML = h;
  app.querySelectorAll('.views button').forEach(b => b.onclick = () => { S.view = b.dataset.v; LS.set('ske_view',S.view); Z=null; render(); });
  const v = document.getElementById('view');
  ({map:renderMap, notes:renderNotes, cmp:renderCmp, cards:renderCards, quiz:renderQuizHome})[S.view](v);
}

/* ===== 마인드맵 ===== */
function renderMap(v){
  const T = NOTES[S.part];
  let h = `<p class="hint">가지를 누르면 접었다 폈다 · 핵심단어를 누르면 뜻이 나와요 (핑크 테두리 = 시험 중요)</p>`;
  h += `<div class="mm"><div class="mm-root">${S.part} ${esc(PARTS[S.part].title)}</div>`;
  T.forEach((tp, i) => {
    h += `<div class="mm-br" style="--i:${i}"><button class="mm-topic"><span class="tnum">${i+1}</span><span><b>${esc(tp.t)}</b><small>${esc(tp.ins)}</small></span><span class="arr">▾</span></button><div class="mm-subs">`;
    tp.subs.forEach((sb, j) => {
      h += `<div class="mm-sub" style="--j:${j}"><span class="mm-subt"><span class="sh sh-d"></span>${esc(sb.t)} ${pg(sb.p)}</span><div class="mm-keys">`;
      sb.items.forEach(it => { h += `<button class="${it.imp?'imp':''}" data-id="${it.id}">${esc(it.k)}</button>`; });
      h += `</div></div>`;
    });
    h += `</div></div>`;
  });
  h += `</div>`;
  v.innerHTML = h;
  v.querySelectorAll('.mm-topic').forEach(b => b.onclick = () => b.parentElement.classList.toggle('closed'));
  v.querySelectorAll('.mm-keys button').forEach(b => b.onclick = e => { e.stopPropagation(); showTip(b.dataset.id); });
}
function showTip(id){
  const it = ALL_ITEMS.find(x => x.id === id); if (!it) return;
  tip.innerHTML = `<button data-x>닫기</button><button data-go>노트로</button><b>${esc(it.k)}</b> ${pg(it.p)}<div style="margin-top:6px">${fmt(it.d)}</div>${it.ex?`<div class="ex" style="color:#9FE7D2">${fmt(it.ex)}</div>`:''}`;
  tip.classList.add('show');
  tip.querySelector('[data-x]').onclick = () => tip.classList.remove('show');
  tip.querySelector('[data-go]').onclick = () => { tip.classList.remove('show'); S.view='notes'; LS.set('ske_view','notes'); render();
    const el = document.getElementById('it-'+id); if (el){ el.scrollIntoView({behavior:'smooth',block:'center'}); el.style.background='var(--pink-ll)'; setTimeout(()=>el.style.background='',1600);} };
}
document.addEventListener('click', e => { if (tip.classList.contains('show') && !tip.contains(e.target) && !e.target.closest('.mm-keys')) tip.classList.remove('show'); });

/* ===== 암기노트 ===== */
function renderNotes(v){
  const T = NOTES[S.part];
  let h = `<div class="legend"><span><i class="sh sh-c"></i>주제</span><span><i class="sh sh-d"></i>부주제</span><span><i class="sh sh-p"></i>핵심단어</span><span><i class="sh sh-s"></i>세부 개념</span><span><i class="sh sh-t"></i>응용 사례</span><span><mark class="hl">숫자</mark> 꼭 외울 것</span></div>`;
  h += `<div class="fbar"><button class="chip" data-f="all">전체</button><button class="chip" data-f="todo">안 외운 것만</button><button class="chip" data-f="imp">★ 중요만</button></div>`;
  T.forEach((tp, i) => {
    h += `<section class="topic"><div class="topic-h"><span class="tnum">${i+1}</span><div><h3>${esc(tp.t)} ${pg(tp.p)}</h3><div class="ins">💡 ${esc(tp.ins)}</div></div></div>`;
    tp.subs.forEach(sb => {
      h += `<div class="sub"><div class="sub-h"><span class="sh sh-d"></span><h4>${esc(sb.t)}</h4>${pg(sb.p)}</div>`;
      sb.items.forEach(it => {
        const ox = it.ox ? `<div class="oxline"><span class="tag">OX</span>${esc(it.ox[0])}<button class="reveal">정답</button><div class="oxans"><span class="badge ${it.ox[1]==='O'?'o':'x'}">${it.ox[1]}</span> ${fmt(it.ox[2]||'')} <span class="pg">· ${esc(it.ox[3])}</span></div></div>` : '';
        h += `<div class="item ${checked.has(it.id)?'done':''}" id="it-${it.id}" data-imp="${it.imp?1:0}"><label class="chk"><input type="checkbox" data-id="${it.id}" ${checked.has(it.id)?'checked':''}><small>${it.id}</small></label><div><span class="key">${it.imp?'<span class="star">★</span>':''}${esc(it.k)}</span> ${pg(it.p)}<div class="det">${fmt(it.d)}</div>${it.ex?`<div class="ex">${fmt(it.ex)}</div>`:''}${ox}</div></div>`;
      });
      h += `</div>`;
    });
    h += `</section>`;
  });
  v.innerHTML = h;
  v.querySelectorAll('.chk input').forEach(c => c.onchange = () => { c.checked ? checked.add(c.dataset.id) : checked.delete(c.dataset.id); c.closest('.item').classList.toggle('done', c.checked); saveChecks(); });
  v.querySelectorAll('.reveal').forEach(b => b.onclick = () => b.parentElement.classList.add('open'));
  const chips = v.querySelectorAll('.fbar .chip');
  const apply = f => {
    chips.forEach(c => c.classList.toggle('on', c.dataset.f === f));
    v.querySelectorAll('.item').forEach(el => {
      const id = el.querySelector('input').dataset.id;
      el.style.display = (f==='todo' && checked.has(id)) || (f==='imp' && el.dataset.imp!=='1') ? 'none' : '';
    });
  };
  chips.forEach(c => c.onclick = () => apply(c.dataset.f));
  apply('all');
}

/* ===== 헷갈림 비교 ===== */
function renderCmp(v){
  let h = `<p class="hint">헷갈린다고 한 구간만 골라 짧게 비교했어요. 표 한 장 = 시험 함정 한 개.</p><div class="cmp">`;
  if (S.part === '05') h += calcHTML();
  COMPARE[S.part].forEach(c => {
    h += `<div class="cc"><h3><span class="sh sh-c"></span>${esc(c.t)} ${pg(c.p)}</h3><table><thead><tr>${c.head.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>`;
    c.rows.forEach(r => { h += `<tr>${r.map(x=>`<td>${fmt(x)}</td>`).join('')}</tr>`; });
    h += `</tbody></table><div class="tip"><span>함정</span>${fmt(c.tip)}</div></div>`;
  });
  h += `</div>`;
  v.innerHTML = h;
  if (S.part === '05') bindCalc(v);
}
function calcHTML(){
  return `<div class="calc"><h3>🧮 과세소득 계산 연습 <span class="pg">p.144</span></h3>
  <div class="row"><span class="seg"><button data-t="p" class="on">개인기업</button><button data-t="c">법인기업</button></span></div>
  <div class="row" style="margin-top:8px"><span id="cA">총수입금액</span><input id="cIn" type="number" value="10000" inputmode="numeric"> − <span id="cB">필요경비</span><input id="cEx" type="number" value="6000" inputmode="numeric"> <span>(만원)</span></div>
  <div class="out" id="cOut"></div></div>`;
}
function bindCalc(v){
  let t = 'p';
  const upd = () => {
    const a = +v.querySelector('#cIn').value || 0, b = +v.querySelector('#cEx').value || 0;
    v.querySelector('#cA').textContent = t==='p' ? '총수입금액' : '익금 총액';
    v.querySelector('#cB').textContent = t==='p' ? '필요경비' : '손금 총액';
    v.querySelector('#cOut').innerHTML = `과세소득 = <mark class="hl">${(a-b).toLocaleString()}만원</mark> → ${t==='p' ? '<b>소득세</b> (6~38% 누진)' : '<b>법인세</b> (10~20%) + 주주 배당소득세'}`;
  };
  v.querySelectorAll('.seg button').forEach(b => b.onclick = () => { t = b.dataset.t; v.querySelectorAll('.seg button').forEach(x=>x.classList.toggle('on',x===b)); upd(); });
  v.querySelectorAll('.calc input').forEach(i => i.oninput = upd);
  upd();
}

/* ===== 낱말카드 ===== */
function renderCards(v){
  const list = ITEMS[S.part];
  let h = `<p class="hint">카드를 누르면 뒤집혀서 뜻이 나와요. 외운 카드는 암기노트에서 체크!</p>`;
  h += `<div class="fbar">${[['all','전체'],['imp','★ 중요'],['todo','안 외운 것']].map(([k,l])=>`<button class="chip ${S.fcFilter===k?'on':''}" data-f="${k}">${l}</button>`).join('')}<button class="chip" data-shuffle>섞기</button><button class="chip" data-flipall>모두 뒤집기</button></div><div class="cards">`;
  let arr = list.filter(it => S.fcFilter==='all' || (S.fcFilter==='imp' && it.imp) || (S.fcFilter==='todo' && !checked.has(it.id)));
  if (S.shuffle) arr = arr.slice().sort(() => Math.random()-.5);
  arr.forEach(it => {
    h += `<div class="fc" tabindex="0"><div class="fc-in"><div class="fc-f ${it.imp?'imp':''}"><small>${it.id}</small><b>${esc(it.k)}</b>${pg(it.p)}</div><div class="fc-b"><div>${fmt(it.d)}</div>${it.ex?`<div class="ex">${fmt(it.ex)}</div>`:''}${pg(it.p)}</div></div></div>`;
  });
  h += `</div>`;
  v.innerHTML = h;
  v.querySelectorAll('.fc').forEach(c => { c.onclick = () => c.classList.toggle('flip'); c.onkeydown = e => { if (e.key==='Enter'||e.key===' ') { e.preventDefault(); c.classList.toggle('flip'); } }; });
  v.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { S.fcFilter = b.dataset.f; S.shuffle=false; renderCards(v); });
  v.querySelector('[data-shuffle]').onclick = () => { S.shuffle = true; renderCards(v); };
  v.querySelector('[data-flipall]').onclick = () => { const cs = v.querySelectorAll('.fc'); const any = [...cs].some(c=>!c.classList.contains('flip')); cs.forEach(c=>c.classList.toggle('flip', any)); };
}

/* ===== 문제풀이 ===== */
function toQ(part, r){
  return r[0]==='ox'
    ? { part, ty:'ox', n:r[1], q:r[2], a:r[3], ex:r[4], p:r[5], key:part+'-'+r[1] }
    : { part, ty:'mc', n:r[1], q:r[2], o:r[3], a:r[4], ex:r[5], p:r[6], key:part+'-'+r[1] };
}
const QS = {}; Object.keys(Q).forEach(p => QS[p] = Q[p].map(r => toQ(p,r)));
const isEst = q => q.n.startsWith('E');
/* 문제 문장에 형광펜 + 작은 메모 */
function markText(q){
  const t = q.q, fx = (typeof FIX!=='undefined' && FIX[q.key]) || [];
  let out = '', pos = 0;
  fx.forEach(([ph, note]) => {
    const i = t.indexOf(ph, pos); if (i < 0) return;
    const ok = note.startsWith('✓');
    out += esc(t.slice(pos, i)) + `<span class="mk ${ok?'good':'bad'}">${esc(ph)}</span><span class="fx ${ok?'g':''}">${esc(note)}</span>`;
    pos = i + ph.length;
  });
  out += esc(t.slice(pos));
  if (q.ty === 'mc') out = out.replace(/(아닌 것은|벗어난 것은|벗어 난 것은|벗어나는 것은|틀린 것은|거리가 먼 것은|속하지 않는 것은|해당하지 않는 것은)/, '<span class="mk">$1</span>');
  return out;
}
let Z = null;

function renderQuizHome(v){
  const list = QS[S.part];
  const w = list.filter(q => wrong.has(q.key)).length;
  const est = S.part === '05';
  let h = est ? `<div class="warn">⚠ 5장 연습문제(p.167~) 사진이 없어서, 본문으로 만든 <b>예상문제</b>예요. 교재 연습문제와 문장이 다를 수 있어요.</div>` : `<p class="hint">교재 연습문제 그대로 + 교재 인쇄 정답표 기준이에요. 시험 50문제 중 40문제가 여기서 나와요.</p>`;
  const ox = list.filter(q=>q.ty==='ox').length, mc = list.length-ox;
  h += `<div class="qcard"><div class="qmeta"><span class="src ${est?'e':''}">${est?'예상문제':'교재 연습문제'}</span><span>OX ${ox} · 4지 ${mc}</span></div>
  <div class="qnav" style="flex-wrap:wrap;margin-top:4px">
   <button class="btn" data-m="seq">순서대로 풀기</button>
   <button class="btn ghost" data-m="rand">섞어서 풀기</button>
   <button class="btn ghost" data-m="ox">OX만</button>
   <button class="btn ghost" data-m="mc">4지선다만</button>
   <button class="btn ghost" data-m="wrong" ${w?'':'disabled style="opacity:.4"'}>틀린 문제 ${w}</button>
  </div></div>`;
  v.innerHTML = h;
  v.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    let l = list.slice(); const m = b.dataset.m;
    if (m==='rand') l.sort(()=>Math.random()-.5);
    if (m==='ox') l = l.filter(q=>q.ty==='ox');
    if (m==='mc') l = l.filter(q=>q.ty==='mc');
    if (m==='wrong') l = l.filter(q=>wrong.has(q.key));
    if (!l.length) return;
    startQuiz(l, v, b.textContent.trim());
  });
}
function startQuiz(list, v, title){ Z = { list, i:0, res:{}, title, v }; drawQ(); }
function drawQ(){
  const { list, i, v } = Z;
  if (i >= list.length) return drawResult();
  const q = list[i];
  const est = isEst(q);
  let h = `<div class="qhead"><button class="btn ghost" data-back>← 나가기</button><span class="pg" style="font-size:13px">${esc(Z.title)} · ${i+1} / ${list.length}</span></div>`;
  h += `<div class="qcard" id="qc"><div class="qmeta"><span class="src ${est?'e':''}">${q.part}장 ${est?'예상':'교재 Q'+q.n} · ${q.ty==='ox'?'OX':'4지선다'}</span>${pg(q.p)}</div><p class="qq">${esc(q.q)}</p>`;
  if (q.ty==='ox') h += `<div class="oxbtn"><button data-a="O" style="color:var(--ok)">O</button><button data-a="X" style="color:var(--no)">X</button></div>`;
  else h += `<div class="mcbtn">${q.o.map((o,k)=>`<button data-a="${k+1}"><i>${CIRC[k]}</i><span>${esc(o)}</span></button>`).join('')}</div>`;
  h += `<div class="fb" id="fb"></div><div class="qnav" id="qn" style="display:none"><button class="btn" data-next>${i+1<list.length?'다음 문제 →':'결과 보기'}</button></div>`;
  h += `<div class="qdots">${list.map((x,k)=>`<i class="${Z.res[k]===true?'ok':Z.res[k]===false?'no':''} ${k===i?'cur':''}"></i>`).join('')}</div></div>`;
  v.innerHTML = h;
  v.querySelector('[data-back]').onclick = () => { Z=null; S.part==='mock' ? renderMock() : render(); };
  v.querySelectorAll('[data-a]').forEach(b => b.onclick = () => answer(q, b.dataset.a));
  v.querySelector('[data-next]').onclick = () => { Z.i++; drawQ(); window.scrollTo({top:0,behavior:'smooth'}); };
}
function answer(q, a){
  const v = Z.v, card = v.querySelector('#qc');
  const ok = String(q.a) === String(a);
  Z.res[Z.i] = ok;
  ok ? wrong.delete(q.key) : wrong.add(q.key); LS.set('ske_wrong',[...wrong]);
  card.classList.add('answered');
  v.querySelectorAll('[data-a]').forEach(b => { if (b.dataset.a===String(q.a)) b.classList.add('right'); else if (b.dataset.a===a) b.classList.add('wrong'); });
  if (!ok) {
    v.querySelector('.qq').innerHTML = markText(q);
    if (q.ty === 'mc') {
      const rb = v.querySelector(`[data-a="${q.a}"] span`), wb = v.querySelector(`[data-a="${a}"] span`);
      if (rb) { rb.innerHTML = `<span class="mk good">${esc(q.o[q.a-1])}</span>`; rb.insertAdjacentHTML('afterend', `<span class="fx g">정답${q.ex?' · '+esc(plain(q.ex)):''}</span>`); }
      if (wb) { wb.innerHTML = `<span class="mk bad">${esc(q.o[a-1])}</span>`; wb.insertAdjacentHTML('afterend', '<span class="fx" style="white-space:nowrap">내 답 ✗</span>'); }
    }
  }
  const ans = q.ty==='ox' ? q.a : CIRC[q.a-1];
  const fb = v.querySelector('#fb');
  fb.className = 'fb ' + (ok?'ok':'no');
  fb.innerHTML = `<strong>${ok?'정답!':'오답'}</strong> · 정답 <span class="badge ${q.ty==='ox'?(q.a==='O'?'o':'x'):'o'}">${ans}</span>${q.ex?`<div style="margin-top:4px">${fmt(q.ex)}</div>`:''}`;
  v.querySelector('#qn').style.display = 'flex';
  v.querySelectorAll('.qdots i')[Z.i].className = ok?'ok cur':'no cur';
}
function drawResult(){
  const { list, res, v } = Z;
  const ok = Object.values(res).filter(Boolean).length;
  const wl = list.filter((q,k)=>res[k]===false);
  let h = `<div class="qcard result"><div class="pg">${esc(Z.title)}</div><div class="big">${ok} / ${list.length}</div><p>${ok===list.length?'완벽해요!':'틀린 문제만 한 번 더 보면 돼요.'}</p><div class="qnav" style="justify-content:center;flex-wrap:wrap">${wl.length?'<button class="btn" data-retry>틀린 것만 다시</button>':''}<button class="btn ghost" data-home>처음으로</button></div></div>`;
  if (wl.length) {
    h += `<h3 style="font-family:var(--head);font-weight:400;margin:22px 0 8px">오답 정리</h3>`;
    wl.forEach(q => { h += `<div class="oxline open" style="margin-bottom:8px;background:#fff;border:1px solid var(--line)"><span class="tag">${q.part}장 ${isEst(q)?'예상':'Q'+q.n}</span>${markText(q)}<div class="oxans"><span class="badge ${q.ty==='ox'&&q.a==='X'?'x':'o'}">${q.ty==='ox'?q.a:CIRC[q.a-1]}</span> ${q.ty==='mc'?esc(q.o[q.a-1])+' · ':''}${fmt(q.ex||'')} ${pg(q.p)}</div></div>`; });
  }
  v.innerHTML = h;
  const r = v.querySelector('[data-retry]'); if (r) r.onclick = () => startQuiz(wl, v, '틀린 문제 다시');
  v.querySelector('[data-home]').onclick = () => { Z=null; S.part==='mock' ? renderMock() : render(); };
}

/* ===== 모의고사 ===== */
function renderMock(){
  const all = Object.values(QS).flat();
  const w = all.filter(q=>wrong.has(q.key)).length;
  let h = `<div class="ptitle"><h2><span>50</span> 실전 모의고사</h2><span class="pg">OX 30 + 4지 20 · 50분</span></div>`;
  h += `<div id="view"><div class="qcard"><p class="qq" style="margin-bottom:8px">실제 시험처럼 <b>OX 30문제 + 4지선다 20문제</b>를 3·4·5장에서 무작위로 뽑아요.</p>
  <p class="hint">교재 연습문제(3·4장) ${QS['03'].length + QS['04'].length}개 + 5장 예상문제 ${QS['05'].length}개에서 출제</p>
  <div class="qnav" style="flex-wrap:wrap"><button class="btn" data-go>모의고사 시작</button><button class="btn ghost" data-w ${w?'':'disabled style="opacity:.4"'}>전체 틀린 문제 ${w}</button><button class="btn ghost" data-reset>기록 초기화</button></div></div>
  <div class="strategy"><h3>오늘 시험 전략</h3>
  <ol><li><b>40문제 = 교재 연습문제 그대로.</b> 3·4장 문제풀이를 2바퀴 → 틀린 것만 1바퀴.</li>
  <li>OX 함정은 <b>단어 바꿔치기</b>: 대리점↔독자점, 목적↔목표, 업종↔업태, 성장기↔성숙기, 넓게↔좁게, 50%↔70%.</li>
  <li>숫자 핑크만 훑기: 5/55/40 · 70/30 · 26%·3위 · 63% · 4,800만원 · 20일 · 1863/1898/1979 · 5일 · 3곳.</li>
  <li>교재 정답표가 본문과 엇갈리는 문제: <b>03-Q02 X · 03-Q07 X · 04-Q06 X</b> → 정답표대로.</li></ol></div></div>`;
  app.innerHTML = h;
  const v = document.getElementById('view');
  v.querySelector('[data-go]').onclick = () => {
    const sh = a => a.slice().sort(()=>Math.random()-.5);
    const ox = sh(all.filter(q=>q.ty==='ox')).slice(0,30), mc = sh(all.filter(q=>q.ty==='mc')).slice(0,20);
    startQuiz([...ox, ...mc], v, '모의고사');
  };
  const wb = v.querySelector('[data-w]'); wb.onclick = () => { const l = all.filter(q=>wrong.has(q.key)); if (l.length) startQuiz(l, v, '전체 틀린 문제'); };
  const rb = v.querySelector('[data-reset]'); let armed = false;
  rb.onclick = () => { if (!armed) { armed = true; rb.textContent = '한 번 더 누르면 초기화'; rb.style.color = 'var(--no)'; setTimeout(()=>{ armed=false; rb.textContent='기록 초기화'; rb.style.color=''; }, 3000); return; }
    checked.clear(); wrong.clear(); saveChecks(); LS.set('ske_wrong',[]); renderMock(); };
}

updateProgress();
render();
})();
