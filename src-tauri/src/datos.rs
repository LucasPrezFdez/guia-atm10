//! Lectura de `atm10.db` e `iconos.db`.
//!
//! Las filas se escriben directamente como texto JSON: las listas ya están en JSON dentro de la
//! base, así que se copian tal cual sin convertirlas dos veces.

use rusqlite::{params, types::ValueRef, Connection, OpenFlags, OptionalExtension, Params};
use serde_json::value::RawValue;
use std::{
    cmp::Reverse,
    collections::{HashMap, HashSet},
    path::PathBuf,
    sync::Mutex,
};

/// Texto JSON ya listo para mandarlo a la interfaz.
pub type Json = Box<RawValue>;
type Consulta<T> = rusqlite::Result<T>;

/// Base de datos que se abre al usarla por primera vez y se puede cerrar para soltar memoria.
pub struct Base {
    ruta: PathBuf,
    con: Mutex<Option<Connection>>,
}

impl Base {
    pub fn nueva(ruta: PathBuf) -> Self {
        Self { ruta, con: Mutex::new(None) }
    }

    pub fn cerrar(&self) {
        *self.con.lock().unwrap() = None;
    }

    /// Ejecuta `f` con la conexión abierta. Los errores salen en español, listos para enseñarlos.
    pub fn usar<T>(&self, f: impl FnOnce(&Connection) -> Consulta<T>) -> Result<T, String> {
        let nombre = self.ruta.file_name().unwrap_or_default().to_string_lossy();
        let mut con = self.con.lock().unwrap_or_else(|e| e.into_inner());
        if con.is_none() {
            if !self.ruta.is_file() {
                return Err(format!(
                    "Falta el archivo de datos «{nombre}». Cierra la guía del todo y vuelve a abrirla."
                ));
            }
            *con = Some(abrir(&self.ruta).map_err(|e| format!("No se pudo abrir «{nombre}»: {e}"))?);
        }
        f(con.as_ref().unwrap()).map_err(|e| format!("No se pudo leer «{nombre}»: {e}"))
    }
}

fn abrir(ruta: &std::path::Path) -> Consulta<Connection> {
    let c = Connection::open_with_flags(
        ruta,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?;
    // Con mmap las páginas salen de la caché de Windows en vez de copiarse a la memoria del programa
    c.execute_batch("PRAGMA mmap_size=268435456; PRAGMA cache_size=-1024; PRAGMA temp_store=MEMORY;")?;
    c.set_prepared_statement_cache_capacity(32);
    Ok(c)
}

// ---------------------------------------------------------------------------------------------
// De filas a JSON

fn crudo(texto: String) -> Json {
    RawValue::from_string(texto).expect("el JSON lo escribimos nosotros")
}

/// Columnas que en la base son texto JSON y en la interfaz son listas.
const LISTAS: [&str; 12] = [
    "indice", "mods", "objetos", "entradas", "salidas", "notas", "imagenes", "misiones", "deps", "lista",
    "tareas", "premios",
];

fn columnas(st: &rusqlite::Statement) -> Vec<String> {
    st.column_names().map(String::from).collect()
}

fn escribir_fila(fila: &rusqlite::Row, columnas: &[String], s: &mut String) -> Consulta<()> {
    s.push('{');
    for (i, nombre) in columnas.iter().enumerate() {
        if i > 0 {
            s.push(',');
        }
        s.push('"');
        s.push_str(nombre);
        s.push_str("\":");
        match fila.get_ref(i)? {
            // `mod.objetos` es un número con el mismo nombre que una lista: solo se copian los textos
            ValueRef::Text(t) if LISTAS.contains(&nombre.as_str()) => {
                let t = std::str::from_utf8(t)?;
                s.push_str(if serde_json::from_str::<&RawValue>(t).is_ok() { t } else { "[]" });
            }
            ValueRef::Text(t) => {
                s.push_str(&serde_json::to_string(&String::from_utf8_lossy(t)).unwrap())
            }
            ValueRef::Integer(n) => s.push_str(&n.to_string()),
            ValueRef::Real(n) if n.is_finite() => s.push_str(&n.to_string()),
            ValueRef::Null if LISTAS.contains(&nombre.as_str()) => s.push_str("[]"),
            _ => s.push_str("null"),
        }
    }
    s.push('}');
    Ok(())
}

/// Todas las filas de una consulta, como texto de una lista JSON.
fn lista(c: &Connection, sql: &str, p: impl Params) -> Consulta<String> {
    let mut st = c.prepare_cached(sql)?;
    let columnas = columnas(&st);
    let mut filas = st.query(p)?;
    let mut s = String::from("[");
    while let Some(fila) = filas.next()? {
        if s.len() > 1 {
            s.push(',');
        }
        escribir_fila(fila, &columnas, &mut s)?;
    }
    s.push(']');
    Ok(s)
}

/// La primera fila, o `null`.
fn una(c: &Connection, sql: &str, p: impl Params) -> Consulta<Json> {
    let mut st = c.prepare_cached(sql)?;
    let columnas = columnas(&st);
    let mut filas = st.query(p)?;
    let mut s = String::new();
    match filas.next()? {
        Some(fila) => escribir_fila(fila, &columnas, &mut s)?,
        None => s.push_str("null"),
    }
    Ok(crudo(s))
}

// ---------------------------------------------------------------------------------------------
// Texto de búsqueda

/// Minúsculas y sin tildes, para comparar nombres.
pub fn llano(s: &str) -> String {
    s.chars()
        .flat_map(char::to_lowercase)
        .map(|c| match c {
            'á' | 'à' | 'ä' | 'â' => 'a',
            'é' | 'è' | 'ë' | 'ê' => 'e',
            'í' | 'ì' | 'ï' | 'î' => 'i',
            'ó' | 'ò' | 'ö' | 'ô' => 'o',
            'ú' | 'ù' | 'ü' | 'û' => 'u',
            'ñ' => 'n',
            c => c,
        })
        .collect()
}

/// Quita espacios sobrantes y caracteres de control (un `\0` cortaría la consulta en SQLite).
fn limpiar(q: &str) -> String {
    q.split(|c: char| c.is_whitespace() || c.is_control())
        .filter(|p| !p.is_empty())
        .collect::<Vec<_>>()
        .join(" ")
}

/// Consulta FTS5 por palabras: `powah:nitro "x` → `"powah"* "nitro"* "x"*`.
/// Todo va entre comillas, así que `AND`, `NEAR`, `*` o `-` se buscan como texto normal.
pub fn fts_palabras(q: &str) -> Option<String> {
    let partes: Vec<String> = q
        .split(|c: char| !c.is_alphanumeric())
        .filter(|p| !p.is_empty())
        .map(|p| format!("\"{p}\"*"))
        .collect();
    (!partes.is_empty()).then(|| partes.join(" "))
}

/// Consulta FTS5 por trigramas. Devuelve la consulta y los trozos de menos de 3 letras, que los
/// trigramas no pueden encontrar y hay que buscar aparte con LIKE.
pub fn fts_trigramas(q: &str) -> (Option<String>, Vec<String>) {
    let (largas, cortas): (Vec<&str>, Vec<&str>) =
        q.split_whitespace().partition(|p| p.chars().count() >= 3);
    let consulta = largas
        .iter()
        .map(|p| format!("\"{}\"", p.replace('"', "\"\"")))
        .collect::<Vec<_>>()
        .join(" ");
    (
        (!largas.is_empty()).then_some(consulta),
        cortas.into_iter().map(String::from).collect(),
    )
}

/// Escapa lo que LIKE trata como comodín (se usa con `ESCAPE '\'`).
pub fn like(q: &str) -> String {
    q.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_")
}

/// Palabras corrientes en español y cómo se llaman en el juego, que solo sale en inglés. Sin tildes
/// y en singular; las que ya significan algo en inglés («red», «base»…) no están a propósito.
#[rustfmt::skip]
const DICCIONARIO: &[(&str, &str)] = &[
    ("hierro", "iron"), ("oro", "gold"), ("cobre", "copper"), ("estano", "tin"), ("plomo", "lead"),
    ("plata", "silver"), ("acero", "steel"), ("bronce", "bronze"), ("laton", "brass"),
    ("niquel", "nickel"), ("aluminio", "aluminum"), ("uranio", "uranium"), ("carbon", "coal"),
    ("carbon vegetal", "charcoal"), ("diamante", "diamond"), ("esmeralda", "emerald"),
    ("cuarzo", "quartz"), ("amatista", "amethyst"), ("lapislazuli", "lapis"),
    ("piedra luminosa", "glowstone"), ("obsidiana", "obsidian"), ("perla", "pearl"),
    ("lingote", "ingot"), ("pepita", "nugget"), ("polvo", "dust"), ("bloque", "block"),
    ("mena", "ore"), ("mineral", "ore"), ("placa", "plate"), ("engranaje", "gear"),
    ("varilla", "rod"), ("gema", "gem"), ("semilla", "seeds"), ("esencia", "essence"),
    ("fragmento", "shard"), ("piedra", "stone"), ("roca", "cobblestone"), ("arena", "sand"),
    ("tierra", "dirt"), ("madera", "wood"), ("tablon", "planks"), ("tronco", "log"),
    ("palo", "stick"), ("hoja", "leaves"), ("cristal", "glass"), ("vidrio", "glass"),
    ("ladrillo", "brick"), ("lana", "wool"), ("cuero", "leather"), ("hueso", "bone"),
    ("hilo", "string"), ("espada", "sword"), ("pico", "pickaxe"), ("hacha", "axe"),
    ("pala", "shovel"), ("azada", "hoe"), ("arco", "bow"), ("flecha", "arrow"),
    ("escudo", "shield"), ("martillo", "hammer"), ("llave inglesa", "wrench"),
    ("cana de pescar", "fishing rod"), ("casco", "helmet"), ("pechera", "chestplate"),
    ("pantalones", "leggings"), ("botas", "boots"), ("armadura", "armor"), ("mochila", "backpack"),
    ("anillo", "ring"), ("cofre", "chest"), ("barril", "barrel"), ("cajon", "drawer"),
    ("horno", "furnace"), ("mesa de trabajo", "crafting table"),
    ("mesa de encantamientos", "enchanting table"), ("mesa", "table"), ("yunque", "anvil"),
    ("tolva", "hopper"), ("caldero", "cauldron"), ("antorcha", "torch"), ("lampara", "lamp"),
    ("puerta", "door"), ("escalera", "stairs"), ("cama", "bed"), ("libro", "book"),
    ("estanteria", "bookshelf"), ("cubo", "bucket"), ("tuberia", "pipe"), ("tubo", "pipe"),
    ("cinta transportadora", "belt"), ("generador", "generator"), ("bateria", "battery"),
    ("deposito", "tank"), ("tanque", "tank"), ("triturador", "crusher"), ("mejora", "upgrade"),
    ("maquina", "machine"), ("circuito", "circuit"), ("tarjeta", "card"),
    ("terminal inalambrica", "wireless terminal"), ("trigo", "wheat"), ("zanahoria", "carrot"),
    ("patata", "potato"), ("calabaza", "pumpkin"), ("huevo", "egg"), ("miel", "honey"),
    ("pocion", "potion"), ("huevo generador", "spawn egg"), ("estrella del nether", "nether star"),
    ("rojo", "red"), ("azul", "blue"), ("verde", "green"), ("amarillo", "yellow"),
    ("negro", "black"), ("blanco", "white"), ("morado", "purple"), ("naranja", "orange"),
    ("encantado", "enchanted"),
];

fn en_ingles(frase: &str) -> Option<&'static str> {
    let buscar = |f: &str| DICCIONARIO.iter().find(|(es, _)| *es == f).map(|(_, en)| *en);
    // Tal cual, en singular (lingotes, tablones, hachas) o en masculino (lana roja, espada encantada)
    let una = frase.strip_suffix('s').unwrap_or(frase);
    buscar(frase)
        .or_else(|| buscar(una))
        .or_else(|| buscar(frase.strip_suffix("es")?))
        .or_else(|| buscar(&format!("{}o", una.strip_suffix('a')?)))
}

/// La búsqueda en inglés si lleva alguna palabra en español: «lingote de hierro» → «iron ingot».
/// Lo que no está en el diccionario (el nombre de un mod, por ejemplo) se deja igual.
pub fn traducir(q: &str) -> Option<String> {
    const ENLACES: [&str; 11] = ["de", "del", "la", "el", "los", "las", "con", "para", "y", "un", "una"];
    let q = llano(q);
    let palabras: Vec<&str> = q.split_whitespace().collect();
    let mut partes: Vec<&str> = Vec::new();
    let mut traducida = false;
    let mut i = 0;
    while i < palabras.len() {
        // Primero las expresiones de varias palabras: «mesa de trabajo» no es una mesa cualquiera
        let hallada = (1..=3.min(palabras.len() - i))
            .rev()
            .find_map(|n| en_ingles(&palabras[i..i + n].join(" ")).map(|en| (n, en)));
        if let Some((n, en)) = hallada {
            partes.push(en);
            traducida = true;
            i += n;
        } else {
            if !ENLACES.contains(&palabras[i]) {
                partes.push(palabras[i]);
            }
            i += 1;
        }
    }
    // En inglés, lo que describe va delante
    partes.reverse();
    traducida.then(|| partes.join(" "))
}

/// 0 = igual, 1 = empieza así, 2 = alguna palabra empieza así, 3 = lo demás.
fn parecido(nombre: &str, q: &str) -> u8 {
    let n = llano(nombre);
    if n == q {
        0
    } else if n.starts_with(q) {
        1
    } else if n.contains(&format!(" {q}")) {
        2
    } else {
        3
    }
}

/// Los primeros de la lista son los motes de siempre («AE2»), y valen tanto como el nombre.
fn parecido_a_otros(otros: &str, q: &str) -> u8 {
    match otros.split(',').position(|o| llano(o.trim()) == q) {
        Some(0..=2) => 0,
        Some(_) => 2,
        None => 3,
    }
}

// ---------------------------------------------------------------------------------------------
// Consultas del contrato

pub fn resumen(c: &Connection) -> Consulta<Json> {
    una(
        c,
        "SELECT (SELECT valor FROM meta WHERE clave='version_pack') AS version,
                (SELECT COUNT(*) FROM mod) AS mods,
                (SELECT COUNT(*) FROM tutorial) AS tutoriales,
                (SELECT COUNT(*) FROM objeto) AS objetos,
                (SELECT COUNT(*) FROM receta) AS recetas,
                (SELECT COUNT(*) FROM mision) AS misiones",
        [],
    )
}

pub fn categorias(c: &Connection) -> Consulta<Json> {
    lista(
        c,
        "SELECT id, orden, nombre, icono,
                (SELECT COUNT(*) FROM tutorial t WHERE t.categoria = k.id) AS total
         FROM categoria k ORDER BY orden",
        [],
    )
    .map(crudo)
}

pub fn tutoriales(c: &Connection) -> Consulta<Json> {
    lista(
        c,
        "SELECT t.id, t.categoria, t.orden, t.nombre, t.frase, t.dificultad, t.version, t.indice,
                t.mods, t.objetos, t.sin_confirmar
         FROM tutorial t LEFT JOIN categoria k ON k.id = t.categoria
         ORDER BY k.orden, t.orden, t.nombre",
        [],
    )
    .map(crudo)
}

pub fn tutorial(c: &Connection, id: &str) -> Consulta<Json> {
    una(c, "SELECT * FROM tutorial WHERE id = ?1", [id])
}

pub fn mods(c: &Connection) -> Consulta<Json> {
    lista(c, "SELECT * FROM mod ORDER BY nombre COLLATE NOCASE", []).map(crudo)
}

pub fn buscar(c: &Connection, q: &str) -> Consulta<Json> {
    let q = limpiar(q);
    if q.is_empty() {
        return Ok(crudo(r#"{"tutoriales":[],"objetos":[],"misiones":[]}"#.into()));
    }
    let tutoriales = buscar_texto(
        c,
        &q,
        8,
        "SELECT t.nombre, tutorial_fts.buscar, t.id, t.nombre, t.frase, t.categoria
         FROM tutorial_fts JOIN tutorial t ON t.rowid = tutorial_fts.rowid
         WHERE tutorial_fts MATCH ?1 ORDER BY bm25(tutorial_fts, 10, 4, 6, 1) LIMIT 60",
        &["id", "nombre", "frase", "categoria"],
    )?;
    let misiones = buscar_texto(
        c,
        &q,
        8,
        "SELECT m.titulo, '', m.id, m.titulo, m.capitulo, m.icono
         FROM mision_fts JOIN mision m ON m.rowid = mision_fts.rowid
         WHERE mision_fts MATCH ?1 AND m.invisible = 0 ORDER BY bm25(mision_fts, 10, 4, 1) LIMIT 60",
        &["id", "titulo", "capitulo", "icono"],
    )?;
    let (_, objetos) = buscar_objetos(c, &q, None, 0, 24, false)?;
    Ok(crudo(format!(
        r#"{{"tutoriales":{tutoriales},"objetos":{objetos},"misiones":{misiones}}}"#
    )))
}

/// Resultados de lo escrito y, si estaba en español y queda sitio, los de su traducción.
fn buscar_texto(
    c: &Connection,
    q: &str,
    maximo: usize,
    sql: &str,
    columnas: &[&str],
) -> Consulta<String> {
    let mut filas = buscar_palabras(c, q, maximo, sql, columnas)?;
    if filas.len() < maximo {
        if let Some(ingles) = traducir(q) {
            for f in buscar_palabras(c, &ingles, maximo, sql, columnas)? {
                if filas.len() < maximo && !filas.contains(&f) {
                    filas.push(f);
                }
            }
        }
    }
    Ok(format!("[{}]", filas.join(",")))
}

/// Busca por palabras y pone delante lo que se llama igual o empieza igual que lo escrito.
/// Las dos primeras columnas de la consulta son el nombre con el que se compara y sus otros
/// nombres, separados por comas.
fn buscar_palabras(
    c: &Connection,
    q: &str,
    maximo: usize,
    sql: &str,
    columnas: &[&str],
) -> Consulta<Vec<String>> {
    let Some(consulta) = fts_palabras(q) else { return Ok(Vec::new()) };
    let q = llano(q);
    let mut st = c.prepare_cached(sql)?;
    let mut filas = st
        .query_map([consulta], |f| {
            let mut s = String::from("{");
            for (i, nombre) in columnas.iter().enumerate() {
                let valor: Option<String> = f.get(i + 2)?;
                let coma = if i > 0 { "," } else { "" };
                s.push_str(&format!("{coma}\"{nombre}\":{}", serde_json::to_string(&valor).unwrap()));
            }
            s.push('}');
            let nombre: Option<String> = f.get(0)?;
            let otros: Option<String> = f.get(1)?;
            let puesto = parecido(&nombre.unwrap_or_default(), &q);
            Ok((puesto.min(parecido_a_otros(&otros.unwrap_or_default(), &q)), s))
        })?
        .collect::<Consulta<Vec<_>>>()?;
    filas.sort_by_key(|f| f.0); // estable: a igualdad se mantiene el orden de FTS
    Ok(filas.into_iter().take(maximo).map(|f| f.1).collect())
}

pub fn objetos(
    c: &Connection,
    q: Option<&str>,
    mod_id: Option<&str>,
    desde: u32,
    cuantos: u32,
) -> Consulta<Json> {
    let q = limpiar(q.unwrap_or_default());
    let mod_id = mod_id.filter(|m| !m.is_empty());
    let (total, filas) = buscar_objetos(c, &q, mod_id, desde, cuantos, true)?;
    Ok(crudo(format!(r#"{{"total":{total},"filas":{filas}}}"#)))
}

fn buscar_objetos(
    c: &Connection,
    q: &str,
    mod_id: Option<&str>,
    desde: u32,
    cuantos: u32,
    contar: bool,
) -> Consulta<(u32, String)> {
    let mut p: Vec<String> = Vec::new();
    let mut parametro = |valor: String| {
        p.push(valor);
        format!("?{}", p.len())
    };
    let mut condiciones: Vec<String> = Vec::new();
    let mut origen = "objeto o";
    let mut orden = String::from("o.peso DESC, o.nombre");

    if !q.is_empty() {
        // Escrito en español: se suma lo que sale en inglés, detrás de lo que se llama como lo escrito
        let traduccion = traducir(q).and_then(|ingles| Some((fts_trigramas(&ingles).0?, ingles)));
        let mut puestos = |q: &str, primero: u8| {
            let prefijo = parametro(format!("{}%", like(q)));
            let palabra = parametro(format!("% {}%", like(q)));
            let igual = parametro(q.to_lowercase());
            let empieza = format!("o.nombre LIKE {prefijo} ESCAPE '\\'");
            let casos = format!(
                "WHEN lower(o.nombre) = {igual} OR o.id = {igual} THEN {primero}
                 WHEN {empieza} THEN {} WHEN o.nombre LIKE {palabra} ESCAPE '\\' THEN {} ",
                primero + 1,
                primero + 2
            );
            (empieza, casos)
        };
        let (empieza, mut casos) = puestos(q, 0);
        if let Some((_, ingles)) = &traduccion {
            casos += &puestos(ingles, 3).1;
        }
        let en_fts = |consulta: String| {
            format!("o.rowid IN (SELECT rowid FROM objeto_fts WHERE objeto_fts MATCH {consulta})")
        };
        let mut escrito: Vec<String> = Vec::new();
        let (consulta, cortas) = fts_trigramas(q);
        if let Some(consulta) = consulta {
            let consulta = parametro(consulta);
            escrito.push(if traduccion.is_some() {
                en_fts(consulta)
            } else {
                origen = "objeto_fts JOIN objeto o ON o.rowid = objeto_fts.rowid";
                format!("objeto_fts MATCH {consulta}")
            });
            for corta in cortas {
                let trozo = parametro(format!("%{}%", like(&corta)));
                escrito.push(format!(
                    "(o.nombre LIKE {trozo} ESCAPE '\\' OR o.id LIKE {trozo} ESCAPE '\\')"
                ));
            }
        } else {
            escrito.push(empieza);
        }
        let escrito = escrito.join(" AND ");
        condiciones.push(match traduccion {
            Some((consulta, _)) => {
                let traducido = en_fts(parametro(consulta));
                casos += &format!("WHEN {traducido} THEN 6 ");
                format!("(({escrito}) OR {traducido})")
            }
            None => escrito,
        });
        orden = format!("CASE {casos} ELSE 7 END, o.peso DESC, length(o.nombre), o.nombre");
    }
    if let Some(m) = mod_id {
        // El juego base tiene objetos, pero no sale en la tabla de mods
        let existe = m == "minecraft" || c.prepare_cached("SELECT 1 FROM mod WHERE id = ?1")?.exists([m])?;
        condiciones.push(if existe {
            format!("o.mod = {}", parametro(m.to_string()))
        } else {
            // A medio escribir («@mek»): vale cualquier mod que lo lleve en el id o en el nombre
            let trozo = parametro(format!("%{}%", like(m)));
            format!(
                "o.mod IN (SELECT id FROM mod WHERE id LIKE {trozo} ESCAPE '\\'
                           OR replace(nombre, ' ', '') LIKE {trozo} ESCAPE '\\'
                           UNION ALL SELECT 'minecraft' WHERE 'minecraft' LIKE {trozo} ESCAPE '\\')"
            )
        });
    }
    let donde = if condiciones.is_empty() { "1".into() } else { condiciones.join(" AND ") };

    let total = if contar {
        let mut st = c.prepare_cached(&format!("SELECT COUNT(*) FROM {origen} WHERE {donde}"))?;
        // Aquí no salen los parámetros del orden, y SQLite no admite que sobren
        let usados = st.parameter_count();
        st.query_row(rusqlite::params_from_iter(p.iter().take(usados)), |f| f.get(0))?
    } else {
        0
    };
    let filas = lista(
        c,
        &format!(
            "SELECT o.id, o.nombre, o.mod FROM {origen} WHERE {donde}
             ORDER BY {orden} LIMIT {cuantos} OFFSET {desde}"
        ),
        rusqlite::params_from_iter(&p),
    )?;
    Ok((total, filas))
}

pub fn objeto(c: &Connection, id: &str) -> Consulta<Json> {
    una(
        c,
        "SELECT o.id, o.nombre, o.mod,
                CASE o.mod WHEN 'minecraft' THEN 'Minecraft' ELSE m.nombre END AS modNombre, NULLIF(m.tutorial, '') AS tutorial,
                (SELECT COUNT(DISTINCT receta) FROM receta_objeto WHERE objeto = o.id AND rol = 0) AS hace,
                (SELECT COUNT(*) FROM (SELECT receta FROM receta_objeto WHERE objeto = o.id AND rol = 1 UNION
                 SELECT r.receta FROM objeto_grupo g JOIN grupo_receta r ON r.grupo = g.grupo WHERE g.objeto = o.id)) AS usos
         FROM objeto o LEFT JOIN mod m ON m.id = o.mod WHERE o.id = ?1",
        [id],
    )
}

/// De dónde sale un objeto además de sus recetas: el resumen y todos los sitios.
pub fn origen(c: &Connection, id: &str) -> Consulta<Json> {
    una(c, "SELECT corto, lista FROM origen WHERE objeto = ?1", [id])
}

/// El resumen de cómo se consigue cada objeto. Solo salen los que lo tienen.
pub fn consigue(c: &Connection, ids: &[String]) -> Consulta<HashMap<String, String>> {
    pares(c, "SELECT corto FROM origen WHERE objeto = ?1 AND corto <> ''", ids)
}

/// El objeto que se llama así, sin mirar las mayúsculas. Si hay varios, el de Minecraft o, si no, el más usado.
pub fn llamados(c: &Connection, nombres: &[String]) -> Consulta<HashMap<String, String>> {
    pares(
        c,
        "SELECT id FROM objeto WHERE nombre = ?1 COLLATE NOCASE ORDER BY mod <> 'minecraft', peso DESC LIMIT 1",
        nombres,
    )
}

pub fn nombres(c: &Connection, ids: &[String]) -> Consulta<HashMap<String, String>> {
    pares(c, "SELECT nombre FROM objeto WHERE id = ?1", ids)
}

/// Lo que da la consulta para cada clave, sin las que no dan nada.
fn pares(c: &Connection, sql: &str, claves: &[String]) -> Consulta<HashMap<String, String>> {
    let mut st = c.prepare_cached(sql)?;
    let mut mapa = HashMap::with_capacity(claves.len());
    for clave in claves {
        if let Some(valor) = st.query_row([clave], |f| f.get(0)).optional()? {
            mapa.insert(clave.clone(), valor);
        }
    }
    Ok(mapa)
}

/// Recetas de las que sale (rol 0) o en las que se gasta (rol 1) un objeto. Primero las de la
/// mesa de crafteo y después por máquina. Los huecos que aceptan muchos objetos (cualquier tablón,
/// cualquier lana) no están en `receta_objeto` uno a uno, sino en un grupo.
pub fn recetas(c: &Connection, id: &str, rol: u8, desde: u32, cuantos: u32) -> Consulta<Json> {
    const SUYAS: &str = "SELECT receta FROM receta_objeto WHERE objeto = ?1 AND rol = ?2 UNION
         SELECT r.receta FROM objeto_grupo g JOIN grupo_receta r ON r.grupo = g.grupo WHERE g.objeto = ?1 AND ?2 = 1";
    let total: u32 = c
        .prepare_cached(&format!("SELECT COUNT(*) FROM ({SUYAS})"))?
        .query_row(params![id, rol], |f| f.get(0))?;
    let filas = lista(
        c,
        &format!(
            "SELECT * FROM receta WHERE id IN ({SUYAS})
             ORDER BY tipo NOT LIKE 'minecraft:crafting%', titulo, id LIMIT ?3 OFFSET ?4"
        ),
        params![id, rol, cuantos, desde],
    )?;
    Ok(crudo(format!(r#"{{"total":{total},"filas":{filas}}}"#)))
}

pub fn capitulos(c: &Connection) -> Consulta<Json> {
    lista(
        c,
        "SELECT k.*, m.ids AS misiones FROM capitulo k
         LEFT JOIN (SELECT capitulo, json_group_array(id) AS ids FROM mision GROUP BY capitulo) m
                ON m.capitulo = k.id
         ORDER BY k.orden",
        [],
    )
    .map(crudo)
}

pub fn misiones(c: &Connection, capitulo: &str) -> Consulta<Json> {
    lista(c, "SELECT * FROM mision WHERE capitulo = ?1", [capitulo]).map(crudo)
}

pub fn mision(c: &Connection, id: &str) -> Consulta<Json> {
    una(c, "SELECT * FROM mision WHERE id = ?1", [id])
}

/// Misión que ya se puede hacer.
struct Pendiente {
    id: String,
    capitulo: String,
    orden: i64,
    /// 0 = línea principal, 1 = continúa algo hecho, 2 = lo demás,
    /// 3 = capítulo principal que aún no toca, 4 = capítulo sin grupo.
    prioridad: u8,
    opcional: bool,
    /// Misiones que hay que pasar antes, contando desde el principio de su cadena.
    pasos: usize,
    /// Misiones que quedan más accesibles al hacerla, contando toda la cadena.
    abre: usize,
}

/// Misiones que ya se pueden hacer, de más a menos útiles para avanzar. La línea principal es el
/// primer grupo con nombre; los capítulos sin grupo (bienvenida, recompensas y consejos) van al final.
/// Un capítulo principal que aún no toca (queda algo por hacer en uno anterior) espera detrás de lo
/// demás, salvo las misiones que continúan algo ya hecho en él. Mientras quede algo del primer capítulo
/// principal no se propone nada que no sea suyo o continuación de lo hecho: a quien empieza, los jefes y
/// los mods sueltos solo lo despistan.
pub fn siguientes(c: &Connection, hechas: &[String], cuantas: usize) -> Consulta<Json> {
    let hechas: HashSet<&str> = hechas.iter().map(String::as_str).collect();
    let mut principal = String::new();
    let mut actual: Option<i64> = None;
    let mut primero: Option<i64> = None;
    let mut previas: HashMap<String, Vec<String>> = HashMap::new();
    let mut siguen: HashMap<String, Vec<String>> = HashMap::new();
    let mut listas: Vec<Pendiente> = Vec::new();
    let mut st = c.prepare_cached(
        "SELECT m.id, m.capitulo, m.deps, m.modo_deps, m.opcional, k.orden, COALESCE(k.grupo, ''), m.invisible
         FROM mision m JOIN capitulo k ON k.id = m.capitulo ORDER BY k.orden, m.y, m.x",
    )?;
    let mut filas = st.query([])?;
    while let Some(f) = filas.next()? {
        let grupo: String = f.get(6)?;
        if principal.is_empty() {
            principal.clone_from(&grupo);
        }
        let id: String = f.get(0)?;
        let orden: i64 = f.get(5)?;
        let deps: Option<String> = f.get(2)?;
        let deps: Vec<String> = deps.and_then(|d| serde_json::from_str(&d).ok()).unwrap_or_default();
        for d in &deps {
            siguen.entry(d.clone()).or_default().push(id.clone());
        }
        previas.insert(id.clone(), deps.clone());
        if !grupo.is_empty() && grupo == principal {
            primero.get_or_insert(orden);
        }
        // Las invisibles no salen en el mapa del juego: cuentan como paso previo, pero no se proponen
        if hechas.contains(id.as_str()) || f.get::<_, Option<i64>>(7)?.unwrap_or(0) != 0 {
            continue;
        }
        let opcional = f.get::<_, Option<i64>>(4)?.unwrap_or(0) != 0;
        let es_principal = !grupo.is_empty() && grupo == principal;
        if es_principal && !opcional {
            actual.get_or_insert(orden);
        }
        let modo: Option<String> = f.get(3)?;
        let cumplidas = deps.iter().filter(|d| hechas.contains(d.as_str())).count();
        let basta_una = modo.is_some_and(|m| m.contains("one"));
        if cumplidas == deps.len() || (basta_una && cumplidas > 0) {
            let aun_no_toca = es_principal && cumplidas == 0 && actual.is_some_and(|a| orden > a);
            let prioridad = if grupo.is_empty() {
                4
            } else if aun_no_toca {
                3
            } else if es_principal && !opcional {
                0
            } else if cumplidas > 0 {
                1
            } else {
                2
            };
            let capitulo = f.get(1)?;
            listas.push(Pendiente { id, capitulo, orden, prioridad, opcional, pasos: 0, abre: 0 });
        }
    }
    drop(filas);
    if actual.is_some() && actual == primero && listas.iter().any(|m| m.prioridad < 2) {
        listas.retain(|m| m.prioridad < 2);
    }
    let mut pasos = HashMap::new();
    for m in &mut listas {
        m.pasos = profundidad(&m.id, &previas, &mut pasos);
        m.abre = alcance(&m.id, &siguen);
    }
    // En la línea principal, por orden de capítulo y de menos a más avanzadas; en lo demás, lo que más abre
    listas.sort_by_key(|m| {
        let principal = m.prioridad == 0;
        let (capitulo, pasos) = if principal { (m.orden, m.pasos) } else { (0, 0) };
        (m.prioridad, m.opcional, capitulo, pasos, Reverse(m.abre), m.orden, m.pasos)
    });
    // Por separado, para que la variedad no adelante nunca a los capítulos sin grupo
    let (con_grupo, sin_grupo) = listas.into_iter().partition(|m| m.prioridad < 4);
    let mut elegidas = variar(con_grupo, cuantas);
    elegidas.extend(variar(sin_grupo, cuantas - elegidas.len()));

    let mut st = c.prepare_cached("SELECT * FROM mision WHERE id = ?1")?;
    let columnas = columnas(&st);
    let mut s = String::from("[");
    for m in &elegidas {
        st.query_row([&m.id], |f| {
            if s.len() > 1 {
                s.push(',');
            }
            escribir_fila(f, &columnas, &mut s)
        })?;
    }
    s.push(']');
    Ok(crudo(s))
}

/// Pasos que hay desde el principio de la cadena hasta una misión. Un ciclo cuenta como 0.
fn profundidad<'a>(id: &'a str, previas: &'a HashMap<String, Vec<String>>, ya: &mut HashMap<&'a str, usize>) -> usize {
    if let Some(&n) = ya.get(id) {
        return n;
    }
    ya.insert(id, 0);
    let deps = previas.get(id).map(Vec::as_slice).unwrap_or_default();
    let n = deps.iter().filter(|d| previas.contains_key(*d)).map(|d| profundidad(d, previas, ya) + 1).max().unwrap_or(0);
    ya.insert(id, n);
    n
}

/// Cuántas misiones cuelgan de una, directa o indirectamente.
fn alcance(id: &str, siguen: &HashMap<String, Vec<String>>) -> usize {
    let mut vistas: HashSet<&str> = HashSet::new();
    let mut cola = vec![id];
    while let Some(m) = cola.pop() {
        for s in siguen.get(m).into_iter().flatten() {
            if vistas.insert(s) {
                cola.push(s);
            }
        }
    }
    vistas.len()
}

/// Reparte la lista para que no salgan más de 4 seguidas de un capítulo mientras queden de otros.
fn variar(mut lista: Vec<Pendiente>, cuantas: usize) -> Vec<Pendiente> {
    const SEGUIDAS: usize = 4;
    let mut elegidas: Vec<Pendiente> = Vec::new();
    let mut seguidas = 0;
    while elegidas.len() < cuantas && !lista.is_empty() {
        let i = match elegidas.last() {
            // Se acaba lo que se estaba sacando de un capítulo antes de pasar a otro
            Some(u) if seguidas < SEGUIDAS => {
                lista.iter().position(|m| m.capitulo == u.capitulo && m.prioridad == u.prioridad)
            }
            Some(u) => lista.iter().position(|m| m.capitulo != u.capitulo),
            None => None,
        };
        let m = lista.remove(i.unwrap_or(0));
        let repite = elegidas.last().is_some_and(|u| u.capitulo == m.capitulo);
        seguidas = if repite { seguidas + 1 } else { 1 };
        elegidas.push(m);
    }
    elegidas
}

/// Imagen de iconos.db: tipo y contenido.
pub fn icono(c: &Connection, clave: &str) -> Consulta<Option<(String, Vec<u8>)>> {
    c.prepare_cached("SELECT tipo, datos FROM icono WHERE clave = ?1")?
        .query_row([clave], |f| Ok((f.get(0)?, f.get(1)?)))
        .optional()
}

#[cfg(test)]
mod pruebas;
