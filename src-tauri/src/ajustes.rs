//! Ajustes que se guardan entre sesiones (`ajustes.json` en la carpeta de datos del usuario).

use serde::{Deserialize, Serialize};
use std::{fs, io, io::Write, path::Path, thread, time::Duration};

pub const ATAJO_INICIAL: &str = "Ctrl+Alt+G";

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct Ajustes {
    /// Carpeta de la instancia elegida a mano; `None` = la que se encuentre sola.
    pub instancia: Option<String>,
    /// El usuario quiere el script en la partida: si desaparece, se vuelve a poner.
    pub puente: bool,
    /// Atajo global; vacío = sin atajo.
    pub atajo: String,
    pub siempre_encima: bool,
    pub ventana: Option<Geometria>,
    /// Instancias de antes en las que falta borrar el script (al cambiar de carpeta no se pudo).
    pub quitar_de: Vec<String>,
}

/// Tamaño y posición en píxeles reales, para que no dependan del zoom de cada monitor.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
pub struct Geometria {
    pub x: i32,
    pub y: i32,
    pub ancho: u32,
    pub alto: u32,
    pub maximizada: bool,
}

impl Default for Ajustes {
    fn default() -> Self {
        Self {
            instancia: None,
            puente: false,
            atajo: ATAJO_INICIAL.into(),
            siempre_encima: false,
            ventana: None,
            quitar_de: Vec::new(),
        }
    }
}

impl Ajustes {
    /// Si el archivo falta se empieza con los ajustes de fábrica. Si no se entiende, también, pero
    /// antes se aparta en `ajustes.roto.json`, para que el próximo guardado no se lo lleve por delante.
    pub fn leer(ruta: &Path) -> Self {
        for _ in 0..5 {
            match fs::read(ruta) {
                Ok(texto) => {
                    return serde_json::from_slice(&texto).unwrap_or_else(|_| {
                        let _ = fs::write(ruta.with_extension("roto.json"), &texto);
                        Self::default()
                    })
                }
                Err(e) if e.kind() == io::ErrorKind::NotFound => return Self::default(),
                // Lo tiene ocupado otro programa: suele durar un instante
                Err(_) => thread::sleep(Duration::from_millis(100)),
            }
        }
        let _ = fs::rename(ruta, ruta.with_extension("roto.json"));
        Self::default()
    }

    /// Escribe en un archivo aparte y lo renombra: un corte a medias no deja los ajustes rotos.
    pub fn guardar(&self, ruta: &Path) -> io::Result<()> {
        if let Some(carpeta) = ruta.parent() {
            fs::create_dir_all(carpeta)?;
        }
        let nuevo = ruta.with_extension("nuevo");
        let mut archivo = fs::File::create(&nuevo)?;
        archivo.write_all(&serde_json::to_vec_pretty(self)?)?;
        // Sin esto, un apagón justo después puede dejar el archivo vacío
        archivo.sync_all()?;
        drop(archivo);
        fs::rename(nuevo, ruta)
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn guarda_y_lee() {
        let d = tempfile::tempdir().unwrap();
        let ruta = d.path().join("carpeta nueva").join("ajustes.json");
        let a = Ajustes {
            instancia: Some("C:/Juegos/Año nuevo".into()),
            puente: true,
            ventana: Some(Geometria { x: -1200, y: 30, ancho: 1280, alto: 820, maximizada: false }),
            ..Default::default()
        };
        a.guardar(&ruta).unwrap();
        a.guardar(&ruta).unwrap(); // también encima de uno que ya existe
        assert_eq!(Ajustes::leer(&ruta), a);
    }

    #[test]
    fn roto_o_incompleto_no_falla() {
        let d = tempfile::tempdir().unwrap();
        let ruta = d.path().join("ajustes.json");
        assert_eq!(Ajustes::leer(&ruta), Ajustes::default());
        fs::write(&ruta, "{\"puente\":tr").unwrap();
        assert_eq!(Ajustes::leer(&ruta), Ajustes::default());
        // Lo que había se conserva aunque después se guarde encima
        Ajustes::default().guardar(&ruta).unwrap();
        assert_eq!(fs::read_to_string(d.path().join("ajustes.roto.json")).unwrap(), "{\"puente\":tr");
        fs::write(&ruta, "{\"puente\":true}").unwrap();
        let a = Ajustes::leer(&ruta);
        assert!(a.puente);
        assert_eq!(a.atajo, ATAJO_INICIAL);
    }
}
