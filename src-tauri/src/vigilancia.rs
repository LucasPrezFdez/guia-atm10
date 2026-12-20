//! Vigila `partida.json`. El hilo duerme hasta que Windows avisa de un cambio en la carpeta; solo
//! se despierta por su cuenta para dar por cerrada una partida que ha dejado de escribir.

use crate::{
    estado::{ahora, Estado},
    ventana,
};
use guia_atm10::conexion;
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::mpsc::{Receiver, RecvTimeoutError},
    thread,
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager};

pub enum Aviso {
    /// El juego ha escrito en la carpeta.
    Archivo,
    /// Puede haber cambiado la instancia, el script o la carpeta.
    Revisar,
}

pub fn empezar(app: AppHandle, entrada: Receiver<Aviso>) {
    thread::spawn(move || {
        let mut vigia = None;
        revisar(&app, &mut vigia);
        loop {
            let espera = app.state::<Estado>().partida.lock().unwrap().espera(ahora());
            let aviso = match espera {
                Some(tiempo) => entrada.recv_timeout(tiempo),
                None => entrada.recv().map_err(|_| RecvTimeoutError::Disconnected),
            };
            match aviso {
                Ok(primero) => {
                    // Una escritura llega como varios avisos seguidos: se atienden juntos
                    thread::sleep(Duration::from_millis(40));
                    let hay_revision = std::iter::once(primero)
                        .chain(entrada.try_iter())
                        .fold(false, |r, a| r | matches!(a, Aviso::Revisar));
                    if hay_revision {
                        revisar(&app, &mut vigia);
                    } else if let Some((carpeta, _)) = &vigia {
                        leer(&app, carpeta);
                    }
                }
                Err(RecvTimeoutError::Timeout) => {
                    let caducada = app.state::<Estado>().partida.lock().unwrap().caducar(ahora());
                    if caducada {
                        emitir(&app);
                    }
                }
                Err(RecvTimeoutError::Disconnected) => return,
            }
        }
    });
}

type Vigia = Option<(PathBuf, RecommendedWatcher)>;

/// Repone el script si falta o es antiguo y vigila la carpeta de la instancia actual.
fn revisar(app: &AppHandle, vigia: &mut Vigia) {
    let estado = app.state::<Estado>();
    let (instancia, _) = estado.instancia();
    if let Some(i) = &instancia {
        if estado.ajustes().puente && !conexion::al_dia(i) {
            let _ = conexion::instalar(i);
        }
    }
    let carpeta = instancia.map(|i| conexion::carpeta_partida(&i)).filter(|c| c.is_dir());

    if vigia.as_ref().map(|(c, _)| c) != carpeta.as_ref() {
        *vigia = None;
        if estado.partida.lock().unwrap().olvidar() {
            emitir(app);
        }
    }
    if let Some(carpeta) = carpeta {
        if vigia.is_none() {
            *vigia = vigilar(app, &carpeta).map(|v| (carpeta.clone(), v));
        }
        leer(app, &carpeta);
    }
}

fn vigilar(app: &AppHandle, carpeta: &Path) -> Option<RecommendedWatcher> {
    let avisos = app.state::<Estado>().avisos.clone();
    let mut vigia = notify::recommended_watcher(move |_: notify::Result<notify::Event>| {
        let _ = avisos.send(Aviso::Archivo);
    })
    .ok()?;
    vigia.watch(carpeta, RecursiveMode::NonRecursive).ok()?;
    Some(vigia)
}

fn leer(app: &AppHandle, carpeta: &Path) {
    let archivo = carpeta.join("partida.json");
    for _ in 0..5 {
        let Ok(texto) = fs::read(&archivo) else { return };
        let novedad = app.state::<Estado>().partida.lock().unwrap().leer(&texto, ahora());
        if let Some(novedad) = novedad {
            if novedad.cambio {
                emitir(app);
            }
            if novedad.pedido.is_some() {
                ventana::abrir(app, novedad.pedido);
            }
            return;
        }
        // Pillado a medio escribir
        thread::sleep(Duration::from_millis(60));
    }
}

/// Manda el estado a la interfaz, si hay ventana.
fn emitir(app: &AppHandle) {
    if app.get_webview_window(ventana::PRINCIPAL).is_some() {
        let estado = app.state::<Estado>();
        let partida = estado.partida.lock().unwrap().estado().cloned();
        let _ = app.emit("partida", partida);
    }
}
