//! Se entera de cuándo escribe el juego en `partida.json`.
//!
//! Windows avisa al momento, pero para eso hay que tener la carpeta abierta, y con ella abierta no deja
//! cambiar de nombre la de ATM10. Por eso solo se abre mientras se juega. El resto del tiempo se mira la
//! fecha del archivo cada `SONDEO`, que además vale aunque la carpeta se borre y se vuelva a crear.

use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Arc,
    time::{Duration, SystemTime},
};

pub const SONDEO: Duration = Duration::from_secs(2);

#[derive(Debug, PartialEq)]
pub enum Senal {
    /// El juego ha escrito en la carpeta.
    Archivo,
    /// Windows ya no avisa: la carpeta se ha borrado o movido.
    Perdido,
}

pub struct Vigia {
    carpeta: Option<PathBuf>,
    ojo: Option<RecommendedWatcher>,
    visto: Option<SystemTime>,
    avisar: Arc<dyn Fn(Senal) + Send + Sync>,
}

impl Vigia {
    pub fn nuevo(avisar: impl Fn(Senal) + Send + Sync + 'static) -> Self {
        Self { carpeta: None, ojo: None, visto: None, avisar: Arc::new(avisar) }
    }

    pub fn carpeta(&self) -> Option<&Path> {
        self.carpeta.as_deref()
    }

    /// Cambia la carpeta que se mira. Devuelve si era otra.
    pub fn cambiar(&mut self, carpeta: Option<PathBuf>) -> bool {
        let otra = self.carpeta != carpeta;
        if otra {
            (self.carpeta, self.ojo, self.visto) = (carpeta, None, None);
        }
        otra
    }

    /// Con avisos de Windows, sin tener que mirar la fecha.
    pub fn atento(&self) -> bool {
        self.ojo.is_some()
    }

    /// Mientras se juega pide los avisos de Windows; si no, suelta la carpeta. Devuelve si los acaba de
    /// pedir: entonces hay que leer otra vez, por si el juego ha escrito entre medias.
    pub fn atender(&mut self, jugando: bool) -> bool {
        if !jugando {
            self.ojo = None;
            return false;
        }
        if self.ojo.is_some() {
            return false;
        }
        self.ojo = self.carpeta.as_deref().and_then(|c| self.abrir(c));
        self.ojo.is_some()
    }

    pub fn soltar(&mut self) {
        self.ojo = None;
    }

    /// Si el archivo ha cambiado desde la última vez que se preguntó.
    pub fn hay_novedad(&mut self) -> bool {
        let archivo = self.carpeta.as_ref().map(|c| c.join("partida.json"));
        let fecha = archivo.and_then(|a| fs::metadata(a).ok()?.modified().ok());
        let cambia = fecha.is_some() && fecha != self.visto;
        self.visto = fecha;
        cambia
    }

    /// No se pudo leer: la próxima vez cuenta como nuevo.
    pub fn olvidar_fecha(&mut self) {
        self.visto = None;
    }

    fn abrir(&self, carpeta: &Path) -> Option<RecommendedWatcher> {
        let (avisar, mirada) = (self.avisar.clone(), carpeta.to_path_buf());
        let mut ojo = notify::recommended_watcher(move |e: notify::Result<notify::Event>| {
            // Al borrar la carpeta llega su «Remove» o un error, según cómo lo pille
            let sigue = e.is_ok_and(|e| !(e.kind.is_remove() && e.paths.contains(&mirada)));
            avisar(if sigue { Senal::Archivo } else { Senal::Perdido })
        })
        .ok()?;
        ojo.watch(carpeta, RecursiveMode::NonRecursive).ok()?;
        Some(ojo)
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use std::{sync::mpsc, thread};

    fn escribir(carpeta: &Path, texto: &str) {
        fs::create_dir_all(carpeta).unwrap();
        // La fecha de Windows tiene precisión de sobra, pero dos escrituras seguidas pueden coincidir
        thread::sleep(Duration::from_millis(30));
        fs::write(carpeta.join("partida.json"), texto).unwrap();
    }

    #[test]
    fn sin_jugar_no_impide_mover_la_carpeta() {
        let d = tempfile::tempdir().unwrap();
        let (antes, despues) = (d.path().join("ATM10 ñ"), d.path().join("ATM10 🎬"));
        let carpeta = antes.join("local/guia-atm10");
        escribir(&carpeta, "1");
        let mut v = Vigia::nuevo(|_| {});
        assert!(v.cambiar(Some(carpeta.clone())) && !v.cambiar(Some(carpeta.clone())));
        assert!(v.hay_novedad() && !v.hay_novedad());
        fs::rename(&antes, &despues).unwrap();
        assert!(!v.hay_novedad());
        fs::rename(&despues, &antes).unwrap();
        // jugando sí la tiene abierta, y al dejar de jugar la suelta
        assert!(v.atender(true) && v.atento() && !v.atender(true));
        v.atender(false);
        assert!(!v.atento());
        thread::sleep(Duration::from_millis(300));
        fs::rename(&antes, &despues).unwrap();
    }

    #[test]
    fn avisa_y_se_recupera_si_se_borra_la_carpeta() {
        let d = tempfile::tempdir().unwrap();
        let carpeta = d.path().join("local/guia-atm10");
        escribir(&carpeta, "1");
        let (tx, rx) = mpsc::channel();
        let mut v = Vigia::nuevo(move |s| drop(tx.send(s)));
        v.cambiar(Some(carpeta.clone()));
        assert!(v.atender(true));
        escribir(&carpeta, "2");
        assert_eq!(rx.recv_timeout(Duration::from_secs(5)), Ok(Senal::Archivo));

        fs::remove_dir_all(d.path().join("local")).unwrap();
        while rx.recv_timeout(Duration::from_secs(5)).expect("falta el aviso de carpeta perdida") != Senal::Perdido {}
        v.soltar();
        assert!(!v.atender(true) && !v.hay_novedad());

        escribir(&carpeta, "3");
        assert!(v.hay_novedad() && v.atender(true));
        while rx.try_recv().is_ok() {}
        escribir(&carpeta, "4");
        assert_eq!(rx.recv_timeout(Duration::from_secs(5)), Ok(Senal::Archivo));
    }
}
