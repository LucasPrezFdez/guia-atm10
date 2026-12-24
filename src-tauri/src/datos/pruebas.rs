use super::*;
use serde_json::{json, Value};

/// Base pequeña con el esquema de CONTRATO.md.
pub const ESQUEMA: &str = "
CREATE TABLE meta(clave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE categoria(id TEXT PRIMARY KEY, orden INT, nombre TEXT, icono TEXT);
CREATE TABLE tutorial(id TEXT PRIMARY KEY, categoria TEXT, orden INT, nombre TEXT, frase TEXT, dificultad TEXT, version TEXT, html TEXT, indice TEXT, mods TEXT, objetos TEXT, sin_confirmar INT);
CREATE VIRTUAL TABLE tutorial_fts USING fts5(nombre, frase, buscar, texto, tokenize='unicode61 remove_diacritics 2');
CREATE TABLE mod(id TEXT PRIMARY KEY, nombre TEXT, version TEXT, autor TEXT, descripcion TEXT, tutorial TEXT, objetos INT, recetas INT);
CREATE TABLE objeto(id TEXT PRIMARY KEY, nombre TEXT, mod TEXT, bloque INT, peso INT);
CREATE VIRTUAL TABLE objeto_fts USING fts5(nombre, id, tokenize='trigram');
CREATE TABLE receta(id TEXT PRIMARY KEY, tipo TEXT, titulo TEXT, maquina TEXT, mod TEXT, ancho INT, alto INT, entradas TEXT, salidas TEXT, notas TEXT, estado TEXT);
CREATE TABLE receta_objeto(objeto TEXT, receta TEXT, rol INT);
CREATE INDEX receta_objeto_i ON receta_objeto(objeto, rol);
CREATE TABLE objeto_grupo(objeto TEXT, grupo INT, PRIMARY KEY(objeto, grupo)) WITHOUT ROWID;
CREATE TABLE grupo_receta(grupo INT, receta TEXT, PRIMARY KEY(grupo, receta)) WITHOUT ROWID;
CREATE TABLE origen(objeto TEXT PRIMARY KEY, corto TEXT, lista TEXT) WITHOUT ROWID;
CREATE TABLE capitulo(id TEXT PRIMARY KEY, grupo TEXT, orden INT, titulo TEXT, icono TEXT, total INT, imagenes TEXT);
CREATE TABLE mision(id TEXT PRIMARY KEY, capitulo TEXT, x REAL, y REAL, tam REAL, forma TEXT, titulo TEXT, subtitulo TEXT, texto TEXT, icono TEXT, deps TEXT, tareas TEXT, premios TEXT, opcional INT, modo_deps TEXT, invisible INT DEFAULT 0);
CREATE VIRTUAL TABLE mision_fts USING fts5(titulo, subtitulo, texto, tokenize='unicode61 remove_diacritics 2');
";

const FILAS: &str = r#"
INSERT INTO meta VALUES('version_pack','5.5');
INSERT INTO categoria VALUES('energia',2,'Energía','i/powah:energizing_orb'),('magia',1,'Magia','i/ars:libro');
INSERT INTO tutorial VALUES
 ('powah','energia',1,'Powah','Energía fácil','Fácil','1','<p>hola</p>','[{"id":"a","texto":"A"}]','["powah"]','["powah:crystal_nitro"]',0),
 ('mekanism','energia',2,'Mekanism','Máquinas y energía','Media','1','<p>x</p>','[]','["mekanism"]','',1),
 ('energia-basica','magia',1,'Energía básica','Por dónde empezar','Fácil','1','','[]','[]','[]',0);
INSERT INTO tutorial_fts(rowid,nombre,frase,buscar,texto) SELECT rowid,nombre,frase,CASE id WHEN 'mekanism' THEN 'Mek, meka, red ME, generador' ELSE '' END,html FROM tutorial;
INSERT INTO mod VALUES('powah','Powah','6','x','d','powah',3,2);
INSERT INTO objeto VALUES
 ('powah:crystal_nitro','Nitro Crystal','powah',0,5),
 ('powah:nitro','Nitro','powah',0,1),
 ('powah:nitro_block','Block of Nitro','powah',1,90),
 ('minecraft:iron_ingot','Iron Ingot','minecraft',0,100),
 ('minecraft:iron_block','Iron Block','minecraft',1,50),
 ('minecraft:ender_pearl','Ender Pearl','minecraft',0,40),
 ('minecraft:tnt','TNT','minecraft',1,3),
 ('minecraft:cien','100% "Puro" Oro_x','minecraft',0,1);
INSERT INTO objeto_fts(rowid,nombre,id) SELECT rowid,nombre,id FROM objeto;
INSERT INTO receta VALUES
 ('a:orbe','powah:energizing','Energizing Orb','powah:energizing_orb','powah',0,0,'[{"o":["minecraft:iron_ingot"],"n":1}]','[{"o":["powah:crystal_nitro"],"n":16}]','["10.000 FE"]',''),
 ('b:mesa','minecraft:crafting_shaped','Crafting','minecraft:crafting_table','minecraft',3,3,'[null,{"o":["minecraft:iron_ingot"],"n":1}]','[{"o":["powah:crystal_nitro"],"n":1}]','[]','anadida');
INSERT INTO receta_objeto VALUES('powah:crystal_nitro','a:orbe',0),('powah:crystal_nitro','b:mesa',0),
 ('minecraft:iron_ingot','a:orbe',1),('minecraft:iron_ingot','b:mesa',1),('minecraft:iron_ingot','b:mesa',1);
INSERT INTO origen VALUES('minecraft:ender_pearl','Lo suelta Enderman (50 %)','[{"t":"bicho","x":"Lo suelta Enderman","d":"50 %","e":"minecraft:enderman"}]'),
 ('minecraft:iron_ingot','','[{"t":"cofre","x":"En cofres: Mina","d":"40 %"}]');
INSERT INTO capitulo VALUES('C1','g',1,'Primer capítulo','i/x',3,'[]'),('C2','g',2,'Segundo','i/x',2,'[]');
INSERT INTO mision VALUES
 ('M1','C1',0,0,1,'circle','Empieza aquí','','Coge madera','i/x','[]','[{"id":"T","tipo":"item","texto":"x"}]','[]',0,'',0),
 ('M2','C1',1,0,1.5,'','Hierro','','Funde hierro','i/x','["M1"]','[]','[]',0,'',0),
 ('M3','C1',2,0,1,'','Las dos','','','i/x','["M1","M2"]','[]','[]',0,'',0),
 ('M4','C2',0,0,1,'','Nitro','','Powah','i/x','[]','[]','[]',0,'',0),
 ('M5','C2',1,0,1,'','Con una basta','','','i/x','["M1","M4"]','[]','[]',1,'one_completed',0);
INSERT INTO mision_fts(rowid,titulo,subtitulo,texto) SELECT rowid,titulo,subtitulo,texto FROM mision;
"#;

fn base() -> Connection {
    let c = Connection::open_in_memory().unwrap();
    c.execute_batch(ESQUEMA).unwrap();
    c.execute_batch(FILAS).unwrap();
    c
}

#[allow(clippy::boxed_local)]
fn v(j: Json) -> Value {
    serde_json::from_str(j.get()).unwrap()
}

fn campo(lista: &Value, nombre: &str) -> Vec<String> {
    lista.as_array().unwrap().iter().map(|f| f[nombre].as_str().unwrap().to_string()).collect()
}

fn ids_objetos(c: &Connection, q: &str) -> Vec<String> {
    campo(&v(objetos(c, Some(q), None, 0, 50).unwrap())["filas"], "id")
}

#[test]
fn escapa_las_consultas() {
    assert_eq!(fts_palabras("powah:nitro \"x"), Some("\"powah\"* \"nitro\"* \"x\"*".into()));
    assert_eq!(fts_palabras("¿¡\"*()-"), None);
    assert_eq!(fts_trigramas("di\"amante"), (Some("\"di\"\"amante\"".into()), vec![]));
    assert_eq!(fts_trigramas("me fe"), (None, vec!["me".into(), "fe".into()]));
    assert_eq!(like(r"50%_\"), r"50\%\_\\");
    assert_eq!(llano("ENERGÍA Ñu"), "energia nu");
}

#[test]
fn ninguna_consulta_rara_da_error() {
    let c = base();
    for q in [
        "", " ", "\"", "\"\"\"", "'", "a", "ab", "*", "nitro*", "NEAR(a b)", "AND", "nitro OR", "NOT nitro",
        "-nitro", "nombre:nitro", "^nitro", "(nitro", "nit\0ro", "%", "__", "\\", "c:ingots/iron", "¿qué?",
        "🎬🎬🎬", "ñ", "{}", "a b c d e f g", "nitro a b c d e f", "a;DROP TABLE objeto;--",
    ] {
        buscar(&c, q).unwrap_or_else(|e| panic!("buscar {q:?}: {e}"));
        objetos(&c, Some(q), None, 0, 10).unwrap_or_else(|e| panic!("objetos {q:?}: {e}"));
        objetos(&c, Some(q), Some("powah"), 0, 10).unwrap_or_else(|e| panic!("objetos {q:?}: {e}"));
    }
}

#[test]
fn ordena_exacto_prefijo_y_peso() {
    let c = base();
    // igual > empieza igual > otra palabra empieza igual, aunque esta última pese más
    assert_eq!(ids_objetos(&c, "nitro"), ["powah:nitro", "powah:crystal_nitro", "powah:nitro_block"]);
    assert_eq!(ids_objetos(&c, "IRON"), ["minecraft:iron_ingot", "minecraft:iron_block"]);
    assert_eq!(ids_objetos(&c, "powah:crystal_nitro"), ["powah:crystal_nitro"]);
    // palabras en otro orden, y una de ellas corta
    assert_eq!(ids_objetos(&c, "crystal nitro"), ["powah:crystal_nitro"]);
    assert_eq!(ids_objetos(&c, "nitro of"), ["powah:nitro_block"]);
}

#[test]
fn consultas_cortas_por_prefijo() {
    let c = base();
    assert_eq!(ids_objetos(&c, "ir"), ["minecraft:iron_ingot", "minecraft:iron_block"]);
    assert!(ids_objetos(&c, "p").is_empty()); // solo el principio del nombre
    assert_eq!(ids_objetos(&c, "t"), ["minecraft:tnt"]);
}

#[test]
fn los_comodines_son_texto() {
    let c = base();
    assert_eq!(ids_objetos(&c, "100%"), ["minecraft:cien"]);
    assert_eq!(ids_objetos(&c, "\"puro\""), ["minecraft:cien"]);
    assert_eq!(ids_objetos(&c, "oro_"), ["minecraft:cien"]);
    assert!(ids_objetos(&c, "%").is_empty());
    assert!(ids_objetos(&c, "_").is_empty());
}

#[test]
fn objetos_por_mod_y_paginas() {
    let c = base();
    let r = v(objetos(&c, None, Some("minecraft"), 1, 2).unwrap());
    assert_eq!(r["total"], 5);
    assert_eq!(campo(&r["filas"], "id"), ["minecraft:iron_block", "minecraft:ender_pearl"]);
    let r = v(objetos(&c, Some("nitro"), Some("minecraft"), 0, 9).unwrap());
    assert_eq!(r, json!({"total":0,"filas":[]}));
    assert_eq!(v(objetos(&c, None, None, 0, 3).unwrap())["total"], 8);
    // mod a medio escribir, sin distinguir mayúsculas
    assert_eq!(v(objetos(&c, None, Some("POW"), 0, 9).unwrap())["total"], 3);
    assert_eq!(v(objetos(&c, Some("nitro"), Some("craft"), 0, 9).unwrap())["total"], 0);
    // el juego base no está en la tabla de mods
    assert_eq!(v(objetos(&c, None, Some("Mine"), 0, 9).unwrap())["total"], 5);
    assert_eq!(v(objetos(&c, None, Some("_"), 0, 9).unwrap())["total"], 0);
}

#[test]
fn busqueda_general_sin_tildes() {
    let c = base();
    let r = v(buscar(&c, "energia").unwrap());
    // primero el que se llama así, luego los que lo citan
    assert_eq!(campo(&r["tutoriales"], "id")[0], "energia-basica");
    assert_eq!(r["tutoriales"].as_array().unwrap().len(), 3);
    assert_eq!(campo(&v(buscar(&c, "mek").unwrap())["tutoriales"], "id"), ["mekanism"]);
    assert_eq!((parecido_a_otros("AE2, Red ME", "red me"), parecido_a_otros("a, b, c, Pelé", "pele")), (0, 2));
    let r = v(buscar(&c, "nitro").unwrap());
    assert_eq!(r["misiones"], json!([{"id":"M4","titulo":"Nitro","capitulo":"C2","icono":"i/x"}]));
    assert_eq!(r["objetos"][0], json!({"id":"powah:nitro","nombre":"Nitro","mod":"powah"}));
}

#[test]
fn fichas() {
    let c = base();
    assert_eq!(
        v(resumen(&c).unwrap()),
        json!({"version":"5.5","mods":1,"tutoriales":3,"objetos":8,"recetas":2,"misiones":5})
    );
    let k = v(categorias(&c).unwrap());
    assert_eq!((&k[0]["id"], &k[1]["total"]), (&json!("magia"), &json!(2)));
    let t = v(tutoriales(&c).unwrap());
    assert_eq!(campo(&t, "id"), ["energia-basica", "powah", "mekanism"]);
    assert!(t[1].get("html").is_none());
    assert_eq!(t[1]["mods"], json!(["powah"]));
    assert_eq!(t[2]["objetos"], json!([])); // texto vacío en la base
    let t = v(tutorial(&c, "powah").unwrap());
    assert_eq!((&t["html"], &t["indice"][0]["id"]), (&json!("<p>hola</p>"), &json!("a")));
    assert_eq!(v(tutorial(&c, "nada").unwrap()), Value::Null);
    assert_eq!(v(mods(&c).unwrap())[0]["objetos"], 3);
    assert_eq!(
        v(objeto(&c, "minecraft:iron_ingot").unwrap()),
        json!({"id":"minecraft:iron_ingot","nombre":"Iron Ingot","mod":"minecraft","modNombre":"Minecraft","tutorial":null,"hace":0,"usos":2})
    );
    assert_eq!(v(objeto(&c, "x:y").unwrap()), Value::Null);
    let n = nombres(&c, &["minecraft:tnt".into(), "x:y".into()]).unwrap();
    assert_eq!(n, HashMap::from([("minecraft:tnt".to_string(), "TNT".to_string())]));
}

#[test]
fn de_donde_sale() {
    let c = base();
    let o = v(origen(&c, "minecraft:ender_pearl").unwrap());
    assert_eq!((&o["corto"], &o["lista"][0]["e"]), (&json!("Lo suelta Enderman (50 %)"), &json!("minecraft:enderman")));
    assert_eq!(v(origen(&c, "x:y").unwrap()), Value::Null);
    // Sin resumen no se anuncia, aunque tenga sitios
    let ids = ["minecraft:ender_pearl", "minecraft:iron_ingot", "x:y"].map(String::from);
    assert_eq!(consigue(&c, &ids).unwrap().into_keys().collect::<Vec<_>>(), ["minecraft:ender_pearl"]);
    c.execute("INSERT INTO objeto VALUES('otro:iron','Iron Ingot','otro',0,999)", []).unwrap();
    let n = llamados(&c, &["Iron Ingot".into(), "Iron".into()]).unwrap();
    assert_eq!(n, HashMap::from([("Iron Ingot".to_string(), "minecraft:iron_ingot".to_string())]));
}

#[test]
fn recetas_primero_la_mesa() {
    let c = base();
    let r = v(recetas(&c, "powah:crystal_nitro", 0, 0, 10).unwrap());
    assert_eq!(r["total"], 2);
    assert_eq!(campo(&r["filas"], "id"), ["b:mesa", "a:orbe"]);
    assert_eq!(r["filas"][0]["entradas"][0], Value::Null);
    assert_eq!(r["filas"][1]["notas"], json!(["10.000 FE"]));
    let r = v(recetas(&c, "minecraft:iron_ingot", 1, 1, 10).unwrap());
    assert_eq!((r["total"].as_u64(), r["filas"].as_array().unwrap().len()), (Some(2), 1));
}

#[test]
fn usos_por_grupo() {
    let c = base();
    // El TNT entra en «b:mesa» por un grupo; el hierro, por el grupo y por su cuenta: no se repite
    c.execute_batch(
        "INSERT INTO objeto_grupo VALUES('minecraft:tnt',1),('minecraft:iron_ingot',1);
         INSERT INTO grupo_receta VALUES(1,'b:mesa');",
    )
    .unwrap();
    for (id, usos) in [("minecraft:tnt", 1), ("minecraft:iron_ingot", 2)] {
        assert_eq!(v(objeto(&c, id).unwrap())["usos"], usos);
        assert_eq!(v(recetas(&c, id, 1, 0, 10).unwrap())["total"], usos);
        assert_eq!(v(recetas(&c, id, 0, 0, 10).unwrap())["total"], 0);
    }
}

#[test]
fn busca_en_espanol() {
    let en = |q: &str| traducir(q);
    assert_eq!(en("Lingotes de hierro").as_deref(), Some("iron ingot"));
    assert_eq!(en("espada de diamante").as_deref(), Some("diamond sword"));
    assert_eq!(en("mesa de trabajo").as_deref(), Some("crafting table"));
    assert_eq!(en("MENA de estaño mekanism").as_deref(), Some("mekanism tin ore"));
    assert_eq!(en("lanas rojas").as_deref(), Some("red wool"));
    for q in ["iron ingot", "nitro", "de", "red", "energizing orb", ""] {
        assert_eq!(en(q), None, "{q}");
    }
    // Todas se pueden encontrar: en minúsculas y sin tildes
    assert!(DICCIONARIO.iter().all(|(es, _)| llano(es) == *es));

    let c = base();
    assert_eq!(ids_objetos(&c, "lingote de hierro"), ["minecraft:iron_ingot"]);
    assert_eq!(ids_objetos(&c, "hierro"), ["minecraft:iron_ingot", "minecraft:iron_block"]);
    assert_eq!(ids_objetos(&c, "bloque nitro"), ["powah:nitro_block"]);
    // Lo que se llama como lo escrito va antes que lo traducido
    c.execute_batch(
        "INSERT INTO objeto VALUES('x:gold','Gold Ingot','x',0,999);
         INSERT INTO objeto_fts(rowid,nombre,id) SELECT rowid,nombre,id FROM objeto WHERE mod='x';",
    )
    .unwrap();
    assert_eq!(ids_objetos(&c, "oro"), ["minecraft:cien", "x:gold"]);
    let r = v(objetos(&c, Some("oro"), Some("minecraft"), 0, 1).unwrap());
    assert_eq!((&r["total"], &r["filas"][0]["id"]), (&json!(1), &json!("minecraft:cien")));
    // En las misiones, lo traducido solo rellena
    c.execute("UPDATE mision SET titulo='Iron Age' WHERE id='M4'", []).unwrap();
    c.execute_batch("DELETE FROM mision_fts; INSERT INTO mision_fts(rowid,titulo,subtitulo,texto) SELECT rowid,titulo,subtitulo,texto FROM mision;").unwrap();
    assert_eq!(campo(&v(buscar(&c, "hierro").unwrap())["misiones"], "id"), ["M2", "M4"]);
}

#[test]
fn las_invisibles_no_se_proponen() {
    let c = base();
    c.execute("UPDATE mision SET invisible=1 WHERE id IN ('M2','M4')", []).unwrap();
    let sig = |h: &[&str]| {
        let h: Vec<String> = h.iter().map(|s| s.to_string()).collect();
        campo(&v(siguientes(&c, &h, 9).unwrap()), "id")
    };
    assert_eq!(sig(&["M1"]), ["M5"]); // M3 sigue esperando a M2
    assert_eq!(sig(&["M1", "M2"]), ["M3", "M5"]);
    assert_eq!(v(buscar(&c, "nitro").unwrap())["misiones"], json!([]));
    assert_eq!(v(misiones(&c, "C1").unwrap())[1]["invisible"], 1);
    assert_eq!(v(resumen(&c).unwrap())["misiones"], 5);
}

#[test]
fn misiones_y_siguientes() {
    let c = base();
    let k = v(capitulos(&c).unwrap());
    assert_eq!(k[0]["misiones"], json!(["M1", "M2", "M3"]));
    let m = v(misiones(&c, "C1").unwrap());
    assert_eq!((&m[1]["deps"], &m[1]["tam"]), (&json!(["M1"]), &json!(1.5)));
    assert_eq!(v(mision(&c, "M1").unwrap())["tareas"][0]["id"], "T");

    let sig = |h: &[&str], n| {
        let h: Vec<String> = h.iter().map(|s| s.to_string()).collect();
        campo(&v(siguientes(&c, &h, n).unwrap()), "id")
    };
    assert_eq!(sig(&[], 10), ["M1"]);
    // M2 abre el paso a M3; M5 se abre con una sola de las suyas y continúa M1;
    // M4 empieza el capítulo 2 y no sale, porque en el 1 queda M2
    assert_eq!(sig(&["M1"], 10), ["M2", "M5"]);
    assert_eq!(sig(&["M1", "M2"], 1), ["M3"]);
    assert_eq!(sig(&["M4"], 10), ["M1", "M5"]); // M5 es opcional
    assert!(sig(&["M1", "M2", "M3", "M4", "M5"], 10).is_empty());
}

#[test]
fn siguientes_lo_que_mas_ayuda_a_avanzar() {
    let c = base();
    c.execute_batch("DELETE FROM mision; DELETE FROM capitulo;").unwrap();
    // (capítulo, grupo, misiones sin dependencias, misiones que continúan la primera)
    let capitulos = [
        ("tablon", "", 9, 0),
        ("uno", "Principal", 1, 6),
        ("dos", "Principal", 2, 0),
        ("armas", "Equipo", 3, 0),
        ("powah", "Energía", 2, 5),
    ];
    for (orden, (k, grupo, sueltas, siguen)) in (0i64..).zip(capitulos) {
        c.execute("INSERT INTO capitulo(id,grupo,orden) VALUES(?1,?2,?3)", params![k, grupo, orden]).unwrap();
        for n in 0..sueltas + siguen {
            let deps = if n < sueltas { "[]".into() } else { format!("[\"{k}0\"]") };
            c.execute(
                "INSERT INTO mision(id,capitulo,x,y,deps,opcional) VALUES(?1,?2,?3,0,?4,0)",
                params![format!("{k}{n}"), k, n, deps],
            )
            .unwrap();
        }
    }
    let sig = |h: &[&str], n| {
        let h: Vec<String> = h.iter().map(|s| s.to_string()).collect();
        campo(&v(siguientes(&c, &h, n).unwrap()), "id").join(" ")
    };
    // sin nada hecho: solo el capítulo 1, sin mods sueltos ni tablón
    assert_eq!(sig(&[], 9), "uno0");
    // con algo hecho: 4 del capítulo 1 como mucho, y Powah, que está empezado
    assert_eq!(sig(&["uno0", "powah0"], 99), "uno1 uno2 uno3 uno4 powah2 powah3 powah4 powah5 uno5 uno6 powah6");
    // acabado el capítulo 1 entra todo: el 2, lo que más abre (powah0) y, al final, el tablón
    let uno = ["uno0", "uno1", "uno2", "uno3", "uno4", "uno5", "uno6"];
    assert_eq!(sig(&uno, 8), "dos0 dos1 powah0 powah1 armas0 armas1 armas2 tablon0");
    // lo menos avanzado va antes, aunque en el mapa esté más abajo
    c.execute_batch(r#"UPDATE mision SET deps='["uno1"]' WHERE id='uno2'; UPDATE mision SET deps='[]', y=9 WHERE id='uno6';"#).unwrap();
    assert_eq!(sig(&["uno0", "uno1"], 2), "uno6 uno3");
    assert_eq!(sig(&[], 0), "");
}

#[test]
fn si_falta_la_base_lo_dice_en_espanol() {
    let d = tempfile::tempdir().unwrap();
    let b = Base::nueva(d.path().join("atm10.db"));
    let e = b.usar(resumen).unwrap_err();
    assert!(e.contains("Falta") && e.contains("atm10.db"), "{e}");
    std::fs::write(d.path().join("rota.db"), "esto no es una base de datos").unwrap();
    let e = Base::nueva(d.path().join("rota.db")).usar(resumen).unwrap_err();
    assert!(e.contains("rota.db"), "{e}");
    assert!(!d.path().join("atm10.db").exists());
}

#[test]
fn iconos_y_reapertura() {
    let d = tempfile::tempdir().unwrap();
    let ruta = d.path().join("iconos.db");
    let c = Connection::open(&ruta).unwrap();
    c.execute_batch("CREATE TABLE icono(clave TEXT PRIMARY KEY, tipo TEXT, datos BLOB);
        INSERT INTO icono VALUES('i/minecraft:stone','image/webp',x'0102');").unwrap();
    drop(c);
    let b = Base::nueva(ruta);
    assert_eq!(
        b.usar(|c| icono(c, "i/minecraft:stone")).unwrap(),
        Some(("image/webp".into(), vec![1, 2]))
    );
    b.cerrar();
    assert_eq!(b.usar(|c| icono(c, "i/nada")).unwrap(), None);
}

/// Tiempos con las bases de verdad: `cargo test --release --lib tiempos -- --ignored --nocapture`
#[test]
#[ignore]
fn tiempos_con_las_bases_reales() {
    let datos = std::env::var("GUIA_ATM10_DATOS")
        .unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/../datos").into());
    let b = Base::nueva(std::path::Path::new(&datos).join("atm10.db"));
    let mide = |nombre: String, f: &dyn Fn(&Connection) -> Consulta<usize>| {
        b.usar(|c| f(c)).unwrap();
        let t = std::time::Instant::now();
        let bytes = b.usar(|c| f(c)).unwrap();
        println!("{:>7.2} ms  {bytes:>8} B  {nombre}", t.elapsed().as_secs_f64() * 1e3);
    };
    let largo = |j: Json| j.get().len();
    for q in ["a", "ir", "iron", "ingot", "nitro", "minecraft:", "block of", "estrella", "energia", "hierro", "lingote de hierro", "zzzz"] {
        mide(format!("buscar {q}"), &|c| buscar(c, q).map(largo));
        mide(format!("objetos {q}"), &|c| objetos(c, Some(q), None, 0, 60).map(largo));
    }
    mide("objetos sin texto".into(), &|c| objetos(c, None, None, 0, 60).map(largo));
    mide("objetos de mekanism".into(), &|c| objetos(c, None, Some("mekanism"), 0, 60).map(largo));
    mide("resumen".into(), &|c| resumen(c).map(largo));
    mide("tutoriales".into(), &|c| tutoriales(c).map(largo));
    mide("mods".into(), &|c| mods(c).map(largo));
    mide("capitulos".into(), &|c| capitulos(c).map(largo));
    let capitulo: String = b
        .usar(|c| c.query_row("SELECT capitulo FROM mision GROUP BY 1 ORDER BY COUNT(*) DESC", [], |f| f.get(0)))
        .unwrap();
    mide(format!("misiones de {capitulo}"), &|c| misiones(c, &capitulo).map(largo));
    mide("siguientes".into(), &|c| siguientes(c, &[], 12).map(largo));
    for id in ["minecraft:iron_ingot", "minecraft:oak_planks", "minecraft:redstone", "powah:crystal_nitro"] {
        mide(format!("objeto {id}"), &|c| objeto(c, id).map(largo));
        mide(format!("usos de {id}"), &|c| recetas(c, id, 1, 0, 30).map(largo));
        mide(format!("recetas de {id}"), &|c| recetas(c, id, 0, 0, 30).map(largo));
    }
}
