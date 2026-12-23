//! Los datos de la guía se sacan del ATM10 de cada persona la primera vez. Aquí se comprueba si ya están
//! listos, se cambian los viejos por los nuevos y se encuentran los recursos de la interfaz.

use serde::Deserialize;
use std::{
    fs, io,
    path::{Component, Path, PathBuf},
    thread,
    time::Duration,
};

/// Sube cuando una versión nueva de la app necesita datos nuevos.
pub const FORMATO: &str = include_str!("../../tools/formato.txt");

#[derive(Deserialize)]
struct Listo {
    formato: String,
}

pub fn lista(datos: &Path) -> bool {
    let formato = fs::read(datos.join("listo.json"))
        .ok()
        .and_then(|t| serde_json::from_slice::<Listo>(&t).ok());
    formato.is_some_and(|l| l.formato == FORMATO.trim())
        && ["atm10.db", "iconos.db", "mc/mc.otf"].iter().all(|f| datos.join(f).is_file())
}

/// Versión de ATM10 que hay en una instancia, si el lanzador la deja escrita.
pub fn version(instancia: &Path) -> Option<String> {
    #[derive(Deserialize)]
    struct Ficha {
        version: String,
    }
    let ficha: Ficha = serde_json::from_slice(&fs::read(instancia.join("manifest.json")).ok()?).ok()?;
    Some(ficha.version).filter(|v| !v.is_empty())
}

/// Carpeta donde se van haciendo los datos nuevos, al lado de los que se usan.
pub fn provisional(datos: &Path) -> PathBuf {
    datos.with_file_name("datos.nuevos")
}

fn anteriores(datos: &Path) -> PathBuf {
    datos.with_file_name("datos.viejos")
}

/// Al arrancar: si el programa se cerró a mitad del cambio, lo termina o lo deshace. Lo que se quedó a
/// medio hacer se borra.
pub fn recuperar(datos: &Path) {
    let (nuevos, viejos) = (provisional(datos), anteriores(datos));
    if lista(&nuevos) {
        let _ = estrenar(datos);
    } else {
        let _ = borrar(&nuevos);
    }
    if !datos.exists() {
        let _ = fs::rename(&viejos, datos);
    } else if viejos.exists() {
        let _ = borrar(&viejos);
    }
}

/// Pone los datos nuevos en su sitio. Windows no deja mover archivos abiertos: se insiste un momento.
/// Si falla, los nuevos siguen en su carpeta y se puede volver a llamar.
pub fn estrenar(datos: &Path) -> io::Result<()> {
    let viejos = anteriores(datos);
    // Si faltan los datos, los viejos son la única copia: no se tocan hasta tener los nuevos
    if datos.exists() {
        insistir(|| borrar(&viejos))?;
        insistir(|| fs::rename(datos, &viejos))?;
    }
    if let Err(e) = insistir(|| fs::rename(provisional(datos), datos)) {
        // Mejor los de antes que ninguno
        let _ = fs::rename(&viejos, datos);
        return Err(e);
    }
    let _ = borrar(&viejos);
    Ok(())
}

pub fn borrar(carpeta: &Path) -> io::Result<()> {
    match fs::remove_dir_all(carpeta) {
        Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

fn insistir(mut f: impl FnMut() -> io::Result<()>) -> io::Result<()> {
    for _ in 0..40 {
        match f() {
            Err(e) if e.kind() != io::ErrorKind::NotFound => {}
            r => return r,
        }
        thread::sleep(Duration::from_millis(150));
    }
    f()
}

/// Archivo de `mc/` (letra, marcos, sonidos y fondos) y su tipo. Nunca sale de esa carpeta.
pub fn recurso(datos: &Path, ruta: &str) -> Option<(&'static str, Vec<u8>)> {
    let ruta = Path::new(ruta);
    if !ruta.components().all(|c| matches!(c, Component::Normal(_))) {
        return None;
    }
    let tipo = match ruta.extension()?.to_str()? {
        "png" => "image/png",
        "otf" => "font/otf",
        "ogg" => "audio/ogg",
        _ => return None,
    };
    Some((tipo, fs::read(datos.join("mc").join(ruta)).ok()?))
}

#[cfg(test)]
mod pruebas {
    use super::*;

    fn datos(carpeta: &Path, formato: &str, marca: &str) {
        fs::create_dir_all(carpeta.join("mc/gui")).unwrap();
        for f in ["atm10.db", "iconos.db", "mc/mc.otf", "mc/gui/libro.png"] {
            fs::write(carpeta.join(f), marca).unwrap();
        }
        fs::write(carpeta.join("listo.json"), format!("{{\"formato\":\"{formato}\"}}")).unwrap();
    }

    #[test]
    fn solo_sirven_completos_y_de_este_formato() {
        let d = tempfile::tempdir().unwrap();
        let c = d.path().join("datos");
        assert!(!lista(&c));
        datos(&c, FORMATO.trim(), "x");
        assert!(lista(&c));
        fs::remove_file(c.join("iconos.db")).unwrap();
        assert!(!lista(&c));
        datos(&c, "0", "x");
        assert!(!lista(&c));
        fs::write(c.join("listo.json"), "{").unwrap();
        assert!(!lista(&c));
    }

    #[test]
    fn estrena_los_nuevos_y_conserva_los_viejos_si_falla() {
        let d = tempfile::tempdir().unwrap();
        let c = d.path().join("datos");
        let marca = || fs::read_to_string(c.join("atm10.db")).unwrap();
        // primera vez
        datos(&provisional(&c), "1", "primeros");
        estrenar(&c).unwrap();
        assert_eq!(marca(), "primeros");
        // otra vez encima
        datos(&provisional(&c), "1", "segundos");
        estrenar(&c).unwrap();
        assert_eq!(marca(), "segundos");
        assert_eq!(fs::read_dir(d.path()).unwrap().count(), 1);
        // sin datos nuevos no se pierden los que había
        assert!(estrenar(&c).is_err());
        assert_eq!(marca(), "segundos");
    }

    #[test]
    fn termina_un_cambio_cortado() {
        let d = tempfile::tempdir().unwrap();
        let c = d.path().join("datos");
        let marca = || fs::read_to_string(c.join("atm10.db")).unwrap();
        // cortado entre los dos cambios de nombre
        datos(&anteriores(&c), FORMATO.trim(), "viejos");
        datos(&provisional(&c), FORMATO.trim(), "nuevos");
        recuperar(&c);
        assert_eq!(marca(), "nuevos");
        assert_eq!(fs::read_dir(d.path()).unwrap().count(), 1);
        // nuevos completos que no se pudieron estrenar
        datos(&provisional(&c), FORMATO.trim(), "más nuevos");
        recuperar(&c);
        assert_eq!(marca(), "más nuevos");
        // solo quedan los viejos, y los nuevos están a medias
        fs::rename(&c, anteriores(&c)).unwrap();
        fs::create_dir_all(provisional(&c)).unwrap();
        recuperar(&c);
        assert_eq!(marca(), "más nuevos");
        assert_eq!(fs::read_dir(d.path()).unwrap().count(), 1);
        // sin nada que recuperar no cambia nada
        recuperar(&c);
        assert_eq!(marca(), "más nuevos");
    }

    #[test]
    fn un_archivo_abierto_no_tira_lo_preparado() {
        use std::os::windows::fs::OpenOptionsExt;
        let d = tempfile::tempdir().unwrap();
        let c = d.path().join("datos");
        datos(&c, FORMATO.trim(), "viejos");
        datos(&provisional(&c), FORMATO.trim(), "nuevos");
        // Abierto sin dejar borrar ni mover, como hace SQLite
        let abrir = || fs::OpenOptions::new().read(true).share_mode(3).open(c.join("atm10.db")).unwrap();
        let abierto = abrir();
        assert!(estrenar(&c).is_err());
        assert!(lista(&c) && lista(&provisional(&c)));
        // si se suelta mientras se insiste, sale bien
        let suelta = thread::spawn(move || {
            thread::sleep(Duration::from_millis(500));
            drop(abierto);
        });
        estrenar(&c).unwrap();
        suelta.join().unwrap();
        assert_eq!(fs::read_to_string(c.join("atm10.db")).unwrap(), "nuevos");
    }

    #[test]
    fn los_recursos_no_salen_de_su_carpeta() {
        let d = tempfile::tempdir().unwrap();
        datos(d.path(), "1", "x");
        fs::write(d.path().join("secreto.png"), "no").unwrap();
        assert_eq!(recurso(d.path(), "gui/libro.png").unwrap().0, "image/png");
        assert_eq!(recurso(d.path(), "mc.otf").unwrap().0, "font/otf");
        for mala in ["../secreto.png", "gui/../../secreto.png", "/secreto.png", "C:/secreto.png", "..\\secreto.png", "no.png", "../atm10.db", ""] {
            assert!(recurso(d.path(), mala).is_none(), "{mala}");
        }
    }

    #[test]
    fn lee_la_version_del_pack() {
        let d = tempfile::tempdir().unwrap();
        assert_eq!(version(d.path()), None);
        fs::write(d.path().join("manifest.json"), r#"{"name":"ATM10","version":"8.7"}"#).unwrap();
        assert_eq!(version(d.path()).as_deref(), Some("8.7"));
    }
}
