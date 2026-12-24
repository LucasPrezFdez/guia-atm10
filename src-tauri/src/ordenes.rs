//! Órdenes que llama la interfaz con `invoke`. La lista está en CONTRATO.md.
//!
//! Las de datos llevan `async` para que se ejecuten fuera del hilo de la ventana.

use crate::{
    autoarranque,
    estado::Estado,
    generador::{self, Situacion},
    ventana,
    vigilancia::Aviso,
};
use guia_atm10::{
    conexion::{self, Conexion},
    datos::{self, Json},
};
use serde_json::{json, Value};
use std::{collections::HashMap, path::PathBuf};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_global_shortcut::GlobalShortcutExt;

type Respuesta<T> = Result<T, String>;

#[tauri::command(async)]
pub fn resumen(e: State<'_, Estado>) -> Respuesta<Json> {
    e.datos.usar(datos::resumen)
}

#[tauri::command(async)]
pub fn categorias(e: State<'_, Estado>) -> Respuesta<Json> {
    e.datos.usar(datos::categorias)
}

#[tauri::command(async)]
pub fn tutoriales(e: State<'_, Estado>) -> Respuesta<Json> {
    e.datos.usar(datos::tutoriales)
}

#[tauri::command(async)]
pub fn tutorial(e: State<'_, Estado>, id: String) -> Respuesta<Json> {
    e.datos.usar(|c| datos::tutorial(c, &id))
}

#[tauri::command(async)]
pub fn mods(e: State<'_, Estado>) -> Respuesta<Json> {
    e.datos.usar(datos::mods)
}

#[tauri::command(async)]
pub fn buscar(e: State<'_, Estado>, q: String) -> Respuesta<Json> {
    e.datos.usar(|c| datos::buscar(c, &q))
}

#[tauri::command(async)]
pub fn objetos(
    e: State<'_, Estado>,
    q: Option<String>,
    mod_id: Option<String>,
    desde: Option<u32>,
    cuantos: Option<u32>,
) -> Respuesta<Json> {
    e.datos.usar(|c| {
        datos::objetos(c, q.as_deref(), mod_id.as_deref(), desde.unwrap_or(0), cuantos.unwrap_or(60))
    })
}

#[tauri::command(async)]
pub fn objeto(e: State<'_, Estado>, id: String) -> Respuesta<Json> {
    e.datos.usar(|c| datos::objeto(c, &id))
}

#[tauri::command(async)]
pub fn nombres(e: State<'_, Estado>, ids: Vec<String>) -> Respuesta<HashMap<String, String>> {
    e.datos.usar(|c| datos::nombres(c, &ids))
}

#[tauri::command(async)]
pub fn origen(e: State<'_, Estado>, id: String) -> Respuesta<Json> {
    e.datos.usar(|c| datos::origen(c, &id))
}

#[tauri::command(async)]
pub fn consigue(e: State<'_, Estado>, ids: Vec<String>) -> Respuesta<HashMap<String, String>> {
    e.datos.usar(|c| datos::consigue(c, &ids))
}

#[tauri::command(async)]
pub fn llamados(e: State<'_, Estado>, nombres: Vec<String>) -> Respuesta<HashMap<String, String>> {
    e.datos.usar(|c| datos::llamados(c, &nombres))
}

#[tauri::command(async)]
pub fn recetas(
    e: State<'_, Estado>,
    id: String,
    rol: u8,
    desde: Option<u32>,
    cuantos: Option<u32>,
) -> Respuesta<Json> {
    e.datos.usar(|c| datos::recetas(c, &id, rol, desde.unwrap_or(0), cuantos.unwrap_or(30)))
}

#[tauri::command(async)]
pub fn capitulos(e: State<'_, Estado>) -> Respuesta<Json> {
    e.datos.usar(datos::capitulos)
}

#[tauri::command(async)]
pub fn misiones(e: State<'_, Estado>, capitulo: String) -> Respuesta<Json> {
    e.datos.usar(|c| datos::misiones(c, &capitulo))
}

#[tauri::command(async)]
pub fn mision(e: State<'_, Estado>, id: String) -> Respuesta<Json> {
    e.datos.usar(|c| datos::mision(c, &id))
}

#[tauri::command(async)]
pub fn siguientes(e: State<'_, Estado>, hechas: Vec<String>, cuantas: Option<usize>) -> Respuesta<Json> {
    e.datos.usar(|c| datos::siguientes(c, &hechas, cuantas.unwrap_or(12)))
}

// ---------------------------------------------------------------------------------------------
// Preparación de los datos

#[tauri::command(async)]
pub fn preparacion(e: State<'_, Estado>) -> Situacion {
    generador::situacion(&e)
}

#[tauri::command(async)]
pub fn preparar(app: AppHandle) -> Respuesta<()> {
    generador::empezar(&app)
}

// ---------------------------------------------------------------------------------------------
// Conexión con el juego

#[tauri::command(async)]
pub fn conexion(e: State<'_, Estado>) -> Conexion {
    let (instancia, elegida) = e.instancia();
    Conexion::nueva(instancia.as_deref(), elegida)
}

#[tauri::command(async)]
pub fn instalar_puente(e: State<'_, Estado>) -> Respuesta<Conexion> {
    let i = instancia(&e)?;
    conexion::instalar(&i).map_err(|x| format!("No se pudo copiar el script en el juego: {x}"))?;
    e.cambiar(|a| a.puente = true)?;
    let _ = e.avisos.send(Aviso::Revisar);
    Ok(conexion(e))
}

#[tauri::command(async)]
pub fn quitar_puente(e: State<'_, Estado>) -> Respuesta<Conexion> {
    // Primero el ajuste, para que nadie lo vuelva a poner entre medias
    e.cambiar(|a| a.puente = false)?;
    conexion::quitar(&instancia(&e)?)
        .map_err(|x| format!("No se pudo borrar el script del juego: {x}"))?;
    Ok(conexion(e))
}

fn instancia(e: &Estado) -> Respuesta<PathBuf> {
    e.instancia().0.ok_or_else(|| {
        "No se encuentra All the Mods 10 en este ordenador. Elige su carpeta a mano.".to_string()
    })
}

/// Sin `ruta` abre el selector de carpetas de Windows; si se cancela, no cambia nada.
/// Con la ruta vacía vuelve a buscarla sola.
#[tauri::command]
pub async fn elegir_instancia(app: AppHandle, ruta: Option<String>) -> Respuesta<Conexion> {
    let e = app.state::<Estado>();
    let ruta = match ruta {
        Some(r) => r,
        None => {
            let mut selector =
                rfd::AsyncFileDialog::new().set_title("Elige la carpeta de All the Mods 10");
            if let Some(v) = app.get_webview_window(ventana::PRINCIPAL) {
                selector = selector.set_parent(&v);
            }
            if let Some(i) = e.instancia().0 {
                selector = selector.set_directory(i);
            }
            match selector.pick_folder().await {
                Some(carpeta) => carpeta.path().to_string_lossy().into_owned(),
                None => return Ok(conexion(e)),
            }
        }
    };
    let elegida = match ruta.trim() {
        "" => None,
        r => Some(conexion::validar(&PathBuf::from(r))?.to_string_lossy().into_owned()),
    };
    let antes = e.instancia().0;
    e.cambiar(|a| a.instancia = elegida)?;
    let ahora = e.instancia().0;
    let texto = |i: PathBuf| i.to_string_lossy().into_owned();
    e.cambiar(|a| {
        // La nueva puede ser una de las que estaban por limpiar
        let nueva = ahora.clone().map(texto);
        a.quitar_de.extend(antes.filter(|i| Some(i) != ahora.as_ref()).map(texto));
        a.quitar_de.retain(|i| Some(i) != nueva.as_ref());
        a.quitar_de = conexion::quitar_de(&a.quitar_de);
    })?;
    let _ = e.avisos.send(Aviso::Revisar);
    Ok(conexion(e))
}

#[tauri::command(async)]
pub fn partida(e: State<'_, Estado>) -> Option<Value> {
    e.partida.lock().unwrap().estado().cloned()
}

// ---------------------------------------------------------------------------------------------
// Ventana y programa

/// La interfaz avisa de que ya escucha eventos. Devuelve lo que se pidió mientras cargaba.
#[tauri::command(async)]
pub fn lista(e: State<'_, Estado>) -> Option<Value> {
    let mut interfaz = e.interfaz.lock().unwrap();
    interfaz.lista = true;
    interfaz.pendiente.take().map(|objeto| json!({ "objeto": objeto }))
}

#[tauri::command(async)]
pub fn siempre_encima(app: AppHandle, e: State<'_, Estado>, activo: Option<bool>) -> Respuesta<bool> {
    if let Some(activo) = activo {
        ventana::siempre_encima(&app, activo)?;
    }
    Ok(e.ajustes().siempre_encima)
}

#[tauri::command(async)]
pub fn ocultar(app: AppHandle) -> Respuesta<()> {
    match app.get_webview_window(ventana::PRINCIPAL) {
        Some(v) => v.close().map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

#[tauri::command(async)]
pub fn salir(app: AppHandle) {
    ventana::salir(&app);
}

/// Devuelve el atajo en uso, o un texto vacío si no hay o si lo tiene ocupado otro programa.
#[tauri::command(async)]
pub fn atajo(app: AppHandle, e: State<'_, Estado>, teclas: Option<String>) -> Respuesta<String> {
    if let Some(teclas) = teclas {
        let teclas = teclas.trim();
        if let Err(error) = ventana::poner_atajo(&app, teclas) {
            // Se queda el que había
            let _ = ventana::poner_atajo(&app, &e.ajustes().atajo);
            return Err(error);
        }
        e.cambiar(|a| a.atajo = teclas.to_string())?;
    }
    let teclas = e.ajustes().atajo;
    let activo = !teclas.is_empty() && app.global_shortcut().is_registered(teclas.as_str());
    Ok(if activo { teclas } else { String::new() })
}

#[tauri::command(async)]
pub fn autoarranque(activo: Option<bool>) -> Respuesta<bool> {
    if let Some(activo) = activo {
        autoarranque::poner(activo)
            .map_err(|e| format!("No se pudo cambiar el inicio con Windows: {e}"))?;
    }
    Ok(autoarranque::activo())
}
