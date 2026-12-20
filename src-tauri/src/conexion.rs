//! Encuentra la instancia de ATM10 y pone o quita el script que pasa los datos de la partida.

use serde::{Deserialize, Serialize};
use std::{
    fs, io,
    path::{Path, PathBuf},
    time::SystemTime,
};

pub const SCRIPT: &str = include_str!("../../puente/guia_atm10.js");
/// Número de All the Mods 10 en CurseForge.
const PROYECTO_ATM10: u64 = 925200;

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Conexion {
    pub instancia: Option<String>,
    pub instalado: bool,
    pub al_dia: bool,
    pub carpeta_elegida: bool,
}

impl Conexion {
    pub fn nueva(instancia: Option<&Path>, carpeta_elegida: bool) -> Self {
        Self {
            instancia: instancia.map(|i| i.to_string_lossy().into_owned()),
            instalado: instancia.is_some_and(|i| ruta_script(i).is_file()),
            al_dia: instancia.is_some_and(al_dia),
            carpeta_elegida,
        }
    }
}

pub fn ruta_script(instancia: &Path) -> PathBuf {
    instancia.join("kubejs/client_scripts/guia_atm10.js")
}

pub fn carpeta_partida(instancia: &Path) -> PathBuf {
    instancia.join("local/guia-atm10")
}

pub fn al_dia(instancia: &Path) -> bool {
    fs::read(ruta_script(instancia)).is_ok_and(|t| t == SCRIPT.as_bytes())
}

pub fn instalar(instancia: &Path) -> io::Result<()> {
    let script = ruta_script(instancia);
    fs::create_dir_all(script.parent().unwrap())?;
    // La carpeta se crea ya para poder vigilarla antes de que el juego escriba por primera vez
    fs::create_dir_all(carpeta_partida(instancia))?;
    fs::write(script, SCRIPT)
}

/// Borra solo el script; lo demás de la carpeta del juego no se toca.
pub fn quitar(instancia: &Path) -> io::Result<()> {
    match fs::remove_file(ruta_script(instancia)) {
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        r => r,
    }
}

/// Comprueba una carpeta elegida a mano. Admite también la carpeta de fuera de otros lanzadores,
/// que guardan el juego en `minecraft` o `.minecraft`.
pub fn validar(ruta: &Path) -> Result<PathBuf, String> {
    [ruta.to_path_buf(), ruta.join("minecraft"), ruta.join(".minecraft")]
        .into_iter()
        .find(|r| r.join("kubejs").is_dir())
        .ok_or_else(|| {
            "Esa carpeta no parece la de All the Mods 10: no tiene dentro la carpeta «kubejs».".into()
        })
}

/// Busca ATM10 entre las instancias de CurseForge. Si hay varias, la última usada.
pub fn buscar(instancias: &Path) -> Option<PathBuf> {
    fs::read_dir(instancias)
        .ok()?
        .flatten()
        .map(|e| e.path())
        .filter(|r| r.join("kubejs").is_dir())
        .filter_map(|r| Some((puntos(&r)?, usada(&r), r)))
        .max()
        .map(|(_, _, r)| r)
}

/// 2 = es ATM10 según CurseForge, 1 = solo lo dice el nombre, `None` = es otra cosa.
fn puntos(instancia: &Path) -> Option<u8> {
    #[derive(Deserialize)]
    struct Ficha {
        #[serde(rename = "projectID")]
        proyecto: Option<u64>,
    }
    let ficha = fs::read(instancia.join("minecraftinstance.json"))
        .ok()
        .and_then(|t| serde_json::from_slice::<Ficha>(&t).ok());
    if let Some(proyecto) = ficha.and_then(|f| f.proyecto) {
        return (proyecto == PROYECTO_ATM10).then_some(2);
    }
    let nombre = instancia.file_name()?.to_string_lossy().to_lowercase();
    (nombre.contains("all the mods 10") || nombre.contains("atm10")).then_some(1)
}

fn usada(instancia: &Path) -> SystemTime {
    ["logs/latest.log", "options.txt", "kubejs"]
        .iter()
        .find_map(|r| fs::metadata(instancia.join(r)).ok()?.modified().ok())
        .unwrap_or(SystemTime::UNIX_EPOCH)
}

#[cfg(test)]
mod pruebas {
    use super::*;

    fn instancia(raiz: &Path, nombre: &str, ficha: &str) -> PathBuf {
        let r = raiz.join(nombre);
        fs::create_dir_all(r.join("kubejs/client_scripts")).unwrap();
        if !ficha.is_empty() {
            fs::write(r.join("minecraftinstance.json"), ficha).unwrap();
        }
        r
    }

    #[test]
    fn encuentra_atm10_entre_otras() {
        let d = tempfile::tempdir().unwrap();
        assert_eq!(buscar(d.path()), None);
        assert_eq!(buscar(&d.path().join("no existe")), None);
        instancia(d.path(), "Otro pack", r#"{"projectID":1,"name":"Otro"}"#);
        fs::create_dir_all(d.path().join("ATM10 sin kubejs")).unwrap();
        assert_eq!(buscar(d.path()), None);
        // por el nombre
        let nombre = instancia(d.path(), "mi ATM10", "");
        assert_eq!(buscar(d.path()), Some(nombre));
        // «To the Sky» lleva el mismo nombre, pero es otro pack
        instancia(d.path(), "All the Mods 10 - To the Sky", r#"{"projectID":1298402}"#);
        // por el número de CurseForge, aunque se llame de otra forma
        let buena = instancia(d.path(), "Con los colegas", r#"{"name":"x","projectID":925200}"#);
        assert_eq!(buscar(d.path()), Some(buena));
    }

    #[test]
    fn instala_comprueba_y_quita_solo_su_archivo() {
        let d = tempfile::tempdir().unwrap();
        let i = instancia(d.path(), "ATM10", "");
        let otro = i.join("kubejs/client_scripts/tooltips.js");
        fs::write(&otro, "// del pack").unwrap();

        let c = Conexion::nueva(Some(&i), false);
        assert!(!c.instalado && !c.al_dia);
        instalar(&i).unwrap();
        let c = Conexion::nueva(Some(&i), true);
        assert!(c.instalado && c.al_dia && c.carpeta_elegida);
        assert!(carpeta_partida(&i).is_dir());

        // versión antigua: instalado, pero no al día
        fs::write(ruta_script(&i), "// versión antigua").unwrap();
        let c = Conexion::nueva(Some(&i), false);
        assert!(c.instalado && !c.al_dia);
        instalar(&i).unwrap();
        assert!(al_dia(&i));

        quitar(&i).unwrap();
        quitar(&i).unwrap(); // repetirlo no es un error
        assert!(!ruta_script(&i).exists());
        assert_eq!(fs::read_to_string(&otro).unwrap(), "// del pack");
    }

    #[test]
    fn valida_la_carpeta_elegida() {
        let d = tempfile::tempdir().unwrap();
        assert!(validar(d.path()).unwrap_err().contains("kubejs"));
        let i = instancia(d.path(), "ATM10", "");
        assert_eq!(validar(&i).unwrap(), i);
        // Prism y parecidos
        let dentro = instancia(&d.path().join("Prism"), "minecraft", "");
        assert_eq!(validar(&d.path().join("Prism")).unwrap(), dentro);
    }

    #[test]
    fn sin_instancia() {
        let c = serde_json::to_value(Conexion::nueva(None, false)).unwrap();
        assert_eq!(
            c,
            serde_json::json!({"instancia":null,"instalado":false,"alDia":false,"carpetaElegida":false})
        );
    }
}
