// Comprueba que los objetos, misiones y tutoriales de src/lib/ruta.json existen en datos/atm10.db (solo lectura).
// Pasarlo al actualizar ATM10: node tools/datos/comprobar-ruta.mjs [ruta.json] [atm10.db]. Con DETALLE=1 enseña qué tarea demuestra cada objetivo.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const RAIZ=path.join(path.dirname(fileURLToPath(import.meta.url)),'../..');
const args=process.argv.slice(2);
const json=args.find(a=>a.endsWith('.json'))??path.join(RAIZ,'src/lib/ruta.json');
const base=args.find(a=>a.endsWith('.db'))??path.join(RAIZ,'datos/atm10.db');
const r=JSON.parse(fs.readFileSync(json,'utf8'));
const db=new DatabaseSync(base,{readOnly:true});
const errores=[],avisos=[];
const E=m=>errores.push(m);
const qO=db.prepare('select 1 from objeto where id=?'),qT=db.prepare('select 1 from tutorial where id=?'),qM=db.prepare('select id,titulo,deps,tareas from mision where id=?');
const objeto=(id,d)=>{if(!qO.get(id))E(`${d}: no existe el objeto ${id}`)};
const tutorial=(id,d)=>{if(!qT.get(id))E(`${d}: no existe el tutorial ${id}`)};
const entre=(n,a,b,d)=>{if(!(n>=a&&n<=b))E(`${d}: hay ${n}, deben ser ${a}-${b}`)};
const texto=(t,d,max=200)=>{if(typeof t!=='string'||!t.trim())E(`${d}: texto vacío`);else{if(t.length>max)avisos.push(`${d}: ${t.length} caracteres`);if(!/[.!?]$/.test(t)&&max!==90)E(`${d}: falta el punto final`)}};
const claves=(o,ok,d)=>{for(const k of Object.keys(o))if(!ok.includes(k))E(`${d}: clave desconocida «${k}»`)};
const DIM=['minecraft:overworld','minecraft:the_nether','minecraft:the_end','allthemodium:mining','allthemodium:the_other','allthemodium:the_beyond','twilightforest:twilight_forest','aether:the_aether','undergarden:undergarden','the_bumblezone:the_bumblezone','eternal_starlight:starlight','deeperdarker:otherside'];
const cadena=(id,v=new Set())=>{for(const d of JSON.parse(qM.get(id)?.deps??'[]'))if(!v.has(d)){v.add(d);cadena(d,v)}return v};
const casillas=m=>{const t=JSON.parse(m.tareas);return t.length===0||t.every(x=>x.tipo==='checkmark')};

entre(r.etapas.length,7,10,'etapas');
const etapas=new Set(),objetivos=new Set(),usadas=new Map();let nO=0,nAuto=0,nM=0;
for(const e of r.etapas){
  claves(e,['id','nombre','icono','resumen','objetivos','consejos','evita','lista'],e.id);
  if(etapas.has(e.id))E(`etapa repetida ${e.id}`);etapas.add(e.id);
  objeto(e.icono,`${e.id}/icono`);texto(e.nombre,`${e.id}/nombre`,90);texto(e.resumen,`${e.id}/resumen`);texto(e.lista,`${e.id}/lista`);
  entre(e.objetivos.length,4,7,`${e.id}/objetivos`);entre(e.consejos.length,3,5,`${e.id}/consejos`);entre(e.evita.length,1,3,`${e.id}/evita`);
  e.consejos.forEach((t,i)=>texto(t,`${e.id}/consejos[${i}]`));e.evita.forEach((t,i)=>texto(t,`${e.id}/evita[${i}]`));
  for(const o of e.objetivos){
    const d=`${e.id}/${o.id}`;nO++;claves(o,['id','texto','porque','objeto','misiones','tutorial'],d);
    if(objetivos.has(o.id))E(`objetivo repetido ${o.id}`);objetivos.add(o.id);
    texto(o.texto,`${d}/texto`,90);texto(o.porque,`${d}/porque`);
    if(o.objeto)objeto(o.objeto,d);if(o.tutorial)tutorial(o.tutorial,d);
    if(o.misiones){if(!o.misiones.length)E(`${d}: misiones vacías`);nAuto++}
    for(const id of o.misiones??[]){
      nM++;if(!/^[0-9A-F]{16}$/.test(id)){E(`${d}: id de misión mal escrito ${id}`);continue}
      const m=qM.get(id);if(!m){E(`${d}: no existe la misión ${id}`);continue}
      if(casillas(m))E(`${d}: ${id} es de marcar casilla`);
      if(usadas.has(id))E(`${id} se usa en ${usadas.get(id)} y ${d}`);usadas.set(id,d);
    }
    if(o.misiones&&o.misiones.every(id=>[...cadena(id)].some(x=>casillas(qM.get(x)))))avisos.push(`${d}: toda su cadena previa incluye alguna misión de marcar casilla`);
    if(process.env.DETALLE)for(const id of o.misiones??[]){const m=qM.get(id);console.log(`${d} «${o.texto}» ⇐ ${id} ${m.titulo}: ${JSON.parse(m.tareas).map(t=>`${t.tipo}:${t.o??''}x${t.n??1} ${t.texto}`).join(' + ').slice(0,260)} [${cadena(id).size} previas]`)}
  }
}
entre(r.consejos.length,20,30,'consejos generales');
r.consejos.forEach((c,i)=>{const d=`consejos[${i}]`;claves(c,['texto','cuando','tutorial'],d);texto(c.texto,d);if(c.tutorial)tutorial(c.tutorial,d);
  if(c.cuando){claves(c.cuando,['dimension','vidaBaja','hambreBaja','etapa'],d);if(!Object.keys(c.cuando).length)E(`${d}: «cuando» vacío`);
    if(c.cuando.etapa&&!etapas.has(c.cuando.etapa))E(`${d}: etapa desconocida ${c.cuando.etapa}`);
    if(c.cuando.dimension&&!DIM.includes(c.cuando.dimension))E(`${d}: dimensión desconocida ${c.cuando.dimension}`)}});
for(const a of avisos)console.log('AVISO',a);for(const e of errores)console.log('ERROR',e);
console.log(`${r.etapas.length} etapas, ${nO} objetivos (${nAuto} automáticos, ${nO-nAuto} a mano), ${nM} misiones, ${r.consejos.length} consejos generales. ${errores.length} errores, ${avisos.length} avisos.`);
process.exit(errores.length?1:0);
