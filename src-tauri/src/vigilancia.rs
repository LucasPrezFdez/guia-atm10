//! Vigila `partida.json` y mantiene al día el estado de la partida. Cómo se entera de los cambios está
//! en `vigia.rs`.

use crate::{
    estado::{ahora, Estado},
    ventana,
};
use guia_atm10::{
    conexion,
    vigia::{Senal, Vigia, SONDEO},
};
use std::{
    fs,
    sync::mpsc::{Receiver, RecvTimeoutError},
    thread,
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager};

pub enum Aviso {
    Carpeta(Senal),
    /// Puede haber cambiado la instancia, el script o la carpeta.
    Revisar,
}

pub fn empezar(app: AppHandle, entrada: Receiver<Aviso>) {
    thread::spawn(move || {
        let avisos = app.state::<Estado>().avisos.clone();
        let mut vigia = Vigia::nuevo(move |s| drop(avisos.send(Aviso::Carpeta(s))));
        revisar(&app, &mut vigia);
        loop {
            let caduca = app.state::<Estado>().partida.lock().unwrap().espera(ahora());
            let espera = match caduca {
                Some(tiempo) if vigia.atento() => tiempo,
                otro => otro.map_or(SONDEO, |t| t.min(SONDEO)),
            };
            match entrada.recv_timeout(espera) {
                Ok(primero) => {
                    // Una escritura llega como varios avisos seguidos: se atienden juntos
                    thread::sleep(Duration::from_millis(40));
                    let (mut hay_revision, mut perdida) = (false, false);
                    for aviso in std::iter::once(primero).chain(entrada.try_iter()) {
                        match aviso {
                            Aviso::Revisar => hay_revision = true,
                            Aviso::Carpeta(Senal::Perdido) => perdida = true,
                            Aviso::Carpeta(Senal::Archivo) => {}
                        }
                    }
                    if hay_revision {
                        revisar(&app, &mut vigia);
                    } else {
                        leer(&app, &mut vigia);
                    }
                    if perdida {
                        // Se vuelve a pedir en la siguiente vuelta, tras esperar: así no se insiste sin parar
                        vigia.soltar();
                        continue;
                    }
                }
                Err(RecvTimeoutError::Timeout) => {
                    if vigia.hay_novedad() {
                        leer(&app, &mut vigia);
                    }
                    let caducada = app.state::<Estado>().partida.lock().unwrap().caducar(ahora());
                    if caducada {
                        emitir(&app);
                    }
                }
                Err(RecvTimeoutError::Disconnected) => return,
            }
            let jugando = app.state::<Estado>().partida.lock().unwrap().jugando();
            if vigia.atender(jugando) {
                leer(&app, &mut vigia);
            }
        }
    });
}

/// Repone el script si falta o es antiguo y mira la carpeta de la instancia actual.
fn revisar(app: &AppHandle, vigia: &mut Vigia) {
    let estado = app.state::<Estado>();
    let (instancia, _) = estado.instancia();
    let ajustes = estado.ajustes();
    if let Some(i) = &instancia {
        if ajustes.puente && !conexion::al_dia(i) {
            let _ = conexion::instalar(i);
        }
    }
    if !ajustes.quitar_de.is_empty() {
        let quedan = conexion::quitar_de(&ajustes.quitar_de);
        if quedan != ajustes.quitar_de {
            let _ = estado.cambiar(|a| a.quitar_de.retain(|i| quedan.contains(i)));
        }
    }
    if vigia.cambiar(instancia.map(|i| conexion::carpeta_partida(&i))) {
        let habia = estado.partida.lock().unwrap().olvidar();
        if habia {
            emitir(app);
        }
    }
    leer(app, vigia);
}

fn leer(app: &AppHandle, vigia: &mut Vigia) {
    let Some(archivo) = vigia.carpeta().map(|c| c.join("partida.json")) else { return };
    vigia.hay_novedad(); // lo que se lee ahora ya no es nuevo
    for _ in 0..5 {
        let Ok(texto) = fs::read(&archivo) else { break };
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
    vigia.olvidar_fecha();
}

/// Manda el estado a la interfaz, si hay ventana.
fn emitir(app: &AppHandle) {
    if app.get_webview_window(ventana::PRINCIPAL).is_some() {
        let estado = app.state::<Estado>();
        let partida = estado.partida.lock().unwrap().estado().cloned();
        let _ = app.emit("partida", partida);
    }
}
