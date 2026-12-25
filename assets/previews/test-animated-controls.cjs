// Unit-test the preview's state/interaction logic without a browser or game.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(process.argv[2] || require('node:path').join(__dirname, 'animated-controls.html'), 'utf8');
const script = html.match(/<script>([\s\S]+?)<\/script>/)[1];
class Element {
  constructor(id) {this.dataset={action:id,caption:id};this.attrs={};this.textContent='';this.disabled=false;this.events={};this.capture=null;this.classes=new Set();this.classList={add:(...x)=>x.forEach(c=>this.classes.add(c)),remove:(...x)=>x.forEach(c=>this.classes.delete(c)),toggle:(c,on)=>on?this.classes.add(c):this.classes.delete(c)};}
  addEventListener(k,f){(this.events[k]??=[]).push(f)}
  dispatchEvent(e){(this.events[e.type]||[]).forEach(f=>f(e))}
  event(type,extras={}){this.dispatchEvent({type,preventDefault(){},...extras})}
  setAttribute(k,v){this.attrs[k]=v} removeAttribute(k){delete this.attrs[k]}
  setPointerCapture(p){this.capture=p} hasPointerCapture(p){return this.capture===p} releasePointerCapture(){this.capture=null;this.event('lostpointercapture')}
  getBoundingClientRect(){return {left:0,right:100,top:0,bottom:100}}
}
const ids=['gear','vtol','doors','locks','lights','atc','flashlight','visor'];
const controls=Object.fromEntries(ids.map(k=>[k,new Element(k)]));
const captions=Object.fromEntries(ids.map(k=>[k,new Element(k)]));
const elements={'.sc-panel':new Element(), '#sca-result':new Element(), '#sca-connect':new Element(), '#sca-external':new Element(), '#sca-connection':new Element()};
const root={querySelector:(s)=>elements[s],querySelectorAll:(s)=>Object.values(s==='[data-action]'?controls:captions)};
let seq=0,now=0;const queue=new Map();
const context={document:{getElementById:id=>id==='sc-animation-demo'?root:null},Event:class{constructor(type){this.type=type}},setTimeout:(f,d)=>{const id=++seq;queue.set(id,{f,due:now+d});return id},clearTimeout:id=>queue.delete(id)};
vm.runInNewContext(script,context);
function advance(ms){const end=now+ms; for(;;){const next=[...queue.entries()].filter(([,e])=>e.due<=end).sort((a,b)=>a[1].due-b[1].due)[0];if(!next)break;const [id,e]=next;queue.delete(id);now=e.due;e.f();}now=end;}
function press(id){controls[id].event('pointerdown',{isPrimary:true,button:0,pointerId:1,clientX:50,clientY:50});}
function release(id,x=50){controls[id].event('pointerup',{pointerId:1,clientX:x,clientY:50});controls[id].event('click',{detail:1});}
function tap(id){press(id);release(id)}
assert.equal(controls.gear.dataset.state,'off');
press('gear');assert(controls.gear.classes.has('pressed'));assert.equal(controls.gear.dataset.state,'off');
release('gear');assert.equal(controls.gear.dataset.state,'off');assert.equal(queue.size,1);advance(150);assert.equal(controls.gear.dataset.state,'moving-on');advance(600);assert.equal(controls.gear.dataset.state,'on');assert.equal(controls.gear.attrs['aria-pressed'],'true');
tap('gear');advance(150);assert.equal(controls.gear.dataset.state,'moving-off');advance(600);assert.equal(controls.gear.dataset.state,'off');
press('atc');assert(controls.atc.classes.has('pressed'));advance(2000);assert.equal(queue.size,0);release('atc');assert(!controls.atc.classes.has('pressed'));assert.match(elements['#sca-result'].textContent,/one simulated request/);
press('atc');controls.atc.event('pointermove',{pointerId:1,clientX:150,clientY:50});assert(!controls.atc.classes.has('pressed'));const before=elements['#sca-result'].textContent;release('atc');assert.equal(elements['#sca-result'].textContent,before);
press('flashlight');assert(controls.flashlight.classes.has('pressed'));release('flashlight');assert(!controls.flashlight.classes.has('pressed'));assert.match(elements['#sca-result'].textContent,/unknown/);assert.equal(controls.flashlight.attrs['aria-pressed'],undefined);
tap('visor');assert(controls.visor.classes.has('wiping'));controls.visor.event('animationend',{animationName:'sc-wipe'});assert(!controls.visor.classes.has('wiping'));
elements['#sca-external'].event('click');advance(150);assert.equal(controls.doors.dataset.state,'on');assert.equal(controls.vtol.dataset.state,'moving-on');advance(600);assert.equal(controls.vtol.dataset.state,'on');
tap('vtol');elements['#sca-connect'].event('click');advance(2000);assert.equal(queue.size,0);assert.equal(controls.vtol.dataset.state,'unknown');assert(Object.values(controls).every(b=>b.disabled));
elements['#sca-connect'].event('click');assert.equal(controls.gear.dataset.state,'off');assert(Object.values(controls).every(b=>!b.disabled));
controls.lights.event('keydown',{key:' ',repeat:false});assert(controls.lights.classes.has('pressed'));controls.lights.event('keyup',{key:' '});assert.equal(queue.size,1);advance(150);assert.equal(controls.lights.dataset.state,'on');
console.log('PASS: delayed telemetry, motion/settle, press/release, cancel, visor, external changes, offline/reconnect, keyboard activation.');
