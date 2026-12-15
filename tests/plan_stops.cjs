const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
function section(start, end) {
  const offset = html.indexOf(start), limit = html.indexOf(end, offset);
  assert.ok(offset >= 0 && limit > offset, start);
  return html.slice(offset, limit);
}

function fixture(lecture, isMember = true) {
  const data = new Map(), urls = [], gates = [];
  const body = {scrollTop:99}, overlay = {classList:{add(){},remove(){}}};
  const c = vm.createContext({
    localStorage:{getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)},
    document:{querySelectorAll:()=>[], getElementById:id=>id==='plan-stop-body'?body:overlay},
    isMember, tourActive:false, planStops:[{lec:lecture}], planSkipped:new Set(), planVisited:new Set(),
    cardList:()=>[lecture], lectureRecordingAccess:()=>isMember, telegramId:null, hasRealTg:()=>true,
    vkAccessGranted:false, channelJoined:false, nbWallFake:()=>false, rememberLastLecture(){},
    openTgAccessGate:()=>gates.push('tg'), openVkAccessGate:()=>gates.push('vk'),
    openUrl:url=>urls.push(url), openFreeVersion:url=>urls.push(url), escapeHtml:s=>s, t:()=>'', tf:()=>'', LISTEN_ICON:'',
    plHasAudio:l=>l.has_audio, playLecture(){}, audioPreviewMin:()=>0
  });
  vm.runInContext([
    section('function planStopHasFree(', 'function planStopNode('),
    section('function planLoadMarks()', '// Плоская последовательность'),
    section('function planRefreshMarks()', '// Сброс личного плана'),
    section('function openLectureLink(', 'function openLecture(index)')
  ].join('\n'), c);
  return {c, data, body, urls, gates};
}

test('each guest preview works without links to paid recordings', () => {
  for (const key of ['tg','vk','yt']) {
    const url = 'https://example.test/' + key;
    const {c,body,urls} = fixture({slug:'lesson',['free_'+key+'_url']:url},false);
    c.openPlanStop(0);
    assert.ok(body.innerHTML.includes("planStopWatch(0,'" + key + "')"));
    assert.equal(body.scrollTop,0);
    c.planStopWatch(0,key);
    assert.deepEqual(urls,[url]);
    assert.ok(c.planVisited.has('lesson'));
  }
});

test('a guest cannot open a paid link through the preview action', () => {
  const {c,body,urls} = fixture({slug:'private',link:'https://example.test/private'},false);
  c.openPlanStop(0);
  assert.match(body.innerHTML,/planStopBuy/);
  assert.doesNotMatch(body.innerHTML,/planStopWatch/);
  c.planStopWatch(0,'tg');
  assert.deepEqual(urls,[]);
  assert.equal(c.planVisited.size,0);
});

test('channel and group prompts do not count as visits or erase a skip', () => {
  for (const key of ['tg','vk']) {
    const lec = {slug:'lesson',link:'https://example.test/tg',link_vk:'https://example.test/vk'};
    const {c,urls,gates} = fixture(lec);
    c.planStopSkip(0);
    c.planStopWatch(0,key);
    c.planLoadMarks();
    assert.deepEqual(gates,[key]);
    assert.ok(c.planSkipped.has('lesson'));
    assert.equal(c.planVisited.size,0);
    c.vkAccessGranted = c.channelJoined = true;
    c.openLectureLink(0,key,'plan');
    c.planStopSkip(0);
    c.planLoadMarks();
    assert.deepEqual(urls,['https://example.test/'+key]);
    assert.equal(c.planSkipped.size,0);
    assert.ok(c.planVisited.has('lesson'));
  }
});

test('audio is counted only after playback starts from the plan', () => {
  const lec = {slug:'lesson',has_audio:true};
  const {c} = fixture(lec);
  c.planStopListen(0);
  assert.equal(c.planVisited.size,0);
  Object.assign(c,{plAudio:{paused:false}, plTrack:{lec,pending:true}, plQueueFromPlan:true, plSetPlayIcon(){}});
  const play = vm.runInContext('('+section("plAudio.addEventListener('playing', function(){","});   // v395: звук").split("'playing', ")[1]+'})',c);
  play();
  assert.equal(c.planVisited.size,0);
  c.plTrack.pending=false;
  play();
  c.planLoadMarks();
  assert.ok(c.planVisited.has('lesson'));
});

test('conflicting older marks are resolved in favour of opening', () => {
  const {c,data} = fixture({slug:'done'});
  data.set('club_plan_visited','["done"]');
  data.set('club_plan_skipped','["done","later"]');
  c.planLoadMarks();
  assert.deepEqual([...c.planSkipped],['later']);
  c.planUnskipAll();
  c.planLoadMarks();
  assert.equal(c.planSkipped.size,0);
  assert.ok(c.planVisited.has('done'));
});

function personalMap({seen = [], member = true, count = 11} = {}) {
  const allLectures = Array.from({length: count}, (_, i) => ({
    slug:'l' + i, title:'Lesson ' + i, has_audio:i !== 1
  }));
  const c = vm.createContext({
    allLectures, planSeedStops:allLectures.slice(0,10), planPlaylistHead:[], PLAN_PHASES:[],
    isMember:member, tourActive:false, planCardItems:[], planTcBySlug:{}, buildPlan:()=>[],
    t:()=>'', escapeHtml:x=>x, LISTEN_ICON:'', plHasAudio:l=>l.has_audio,
    streamSeen:new Map(seen.map(slug=>[slug,{}])), localStorage:{getItem:()=>null},
    document:{documentElement:{dataset:{theme:'dark'}}},
    window:{QuizRecommendations:{planItems:()=>[
      {slug:'l0',reasons:['Question','Quiz']}, {slug:'l10',reasons:['Quiz']}
    ]}}
  });
  vm.runInContext(section('const PLAN_STOPS_MAX =', 'function planRailHtml('),c);
  return c;
}

test('map and list open the same local lesson including the extra recommendation', () => {
  const c=personalMap({seen:Array.from({length:10},(_,i)=>'l'+i)});
  const view=c.planMapHtml({});
  assert.equal((view.match(/class="path-row"/g)||[]).length,11);
  assert.equal((view.match(/class="pmap-stop /g)||[]).length,10);
  assert.match(view,/aria-current="step"[^>]+data-plan-slug="l10" onclick="openPlanStop\(10\)"/);
  assert.match(view,/class="path-row" onclick="openPlanStop\(10\)"/);
  assert.match(view,/Question · Quiz/);
  assert.doesNotMatch(view,/path-nav|data-learning="lesson"|openLectureByKey/);
});

test('plan audio starts with an unplayed recording and is not offered as a guest playlist', () => {
  const c=personalMap({seen:['l0']});
  assert.match(c.planMapHtml({}),/Слушать подряд/);
  let index;
  c.planStopListen=i=>{index=i;};
  c.playPlanAudio();
  assert.equal(index,2);
  assert.doesNotMatch(personalMap({member:false}).planMapHtml({}),/path-play|Lesson 10/);
});

test('short, empty and completed maps have no false current step', () => {
  assert.doesNotMatch(personalMap({count:0}).planMapHtml({}),/path-index|path-land/);
  const c=personalMap({count:1});
  assert.match(c.planMapHtml({}),/aria-current="step"/);
  c.streamSeen.set('l0',{});
  assert.doesNotMatch(c.planMapHtml({}),/aria-current="step"/);
});
