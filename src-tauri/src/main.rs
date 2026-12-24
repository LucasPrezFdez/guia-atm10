#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Guía ATM10: programa de bandeja. La ventana se crea al abrirla y se destruye al cerrarla, así
//! que en segundo plano no queda ningún navegador en memoria.

mod autoarranque;
mod estado;
mod generador;
mod ordenes;
mod ventana;
mod vigilancia;

use estado::Estado;
use guia_atm10::{ajustes::Ajustes, conexion, datos, preparacion};
use std::{path::PathBuf, sync::mpsc, time::Duration};
use tauri::{
    http::{Request, Response},
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, RunEvent, WindowEvent,
};

/// Con este argumento el programa arranca en la bandeja, sin ventana.
pub const ARGUMENTO_OCULTA: &str = "--oculta";

/// Lo usa el desinstalador: quita el script de Minecraft y termina, sin abrir nada.
const ARGUMENTO_QUITAR: &str = "--quitar-script";

fn main() {
    if std::env::args().any(|a| a == ARGUMENTO_QUITAR) {
        return quitar_script();
    }
    // Dos hilos bastan: por defecto habría uno por núcleo
    let hilos = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .max_blocking_threads(4)
        .thread_keep_alive(Duration::from_secs(3))
        .enable_all()
        .build()
        .expect("no se pudieron crear los hilos del programa");
    tauri::async_runtime::set(hilos.handle().clone());

    let app = tauri::Builder::default()
        // Tiene que ser el primero: si ya hay otro abierto, este se cierra aquí mismo
        .plugin(tauri_plugin_single_instance::init(|app, argumentos, _| {
            if !argumentos.iter().any(|a| a == ARGUMENTO_OCULTA) {
                ventana::abrir(app, None);
            }
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .register_uri_scheme_protocol("icono", |contexto, peticion| {
            icono(contexto.app_handle(), &peticion)
        })
        .invoke_handler(tauri::generate_handler![
            ordenes::resumen,
            ordenes::categorias,
            ordenes::tutoriales,
            ordenes::tutorial,
            ordenes::mods,
            ordenes::buscar,
            ordenes::objetos,
            ordenes::objeto,
            ordenes::nombres,
            ordenes::origen,
            ordenes::consigue,
            ordenes::llamados,
            ordenes::recetas,
            ordenes::capitulos,
            ordenes::misiones,
            ordenes::mision,
            ordenes::siguientes,
            ordenes::preparacion,
            ordenes::preparar,
            ordenes::conexion,
            ordenes::instalar_puente,
            ordenes::quitar_puente,
            ordenes::elegir_instancia,
            ordenes::partida,
            ordenes::siempre_encima,
            ordenes::ocultar,
            ordenes::salir,
            ordenes::lista,
            ordenes::atajo,
            ordenes::autoarranque,
        ])
        .on_window_event(|ventana, evento| match evento {
            WindowEvent::CloseRequested { .. } => ventana::recordar(ventana),
            WindowEvent::Focused(dentro) => ventana::al_cambiar_foco(ventana, *dentro),
            WindowEvent::Destroyed => ventana.state::<Estado>().soltar_memoria(),
            _ => {}
        })
        .setup(|app| {
            let (avisos, entrada) = mpsc::channel();
            app.manage(Estado::nuevo(app.handle(), avisos)?);
            bandeja(app.handle())?;
            let atajo = app.state::<Estado>().ajustes().atajo;
            // Si otro programa ya usa el atajo, la app funciona igual y `atajo({})` devuelve un texto vacío
            let _ = ventana::poner_atajo(app.handle(), &atajo);
            vigilancia::empezar(app.handle().clone(), entrada);
            if !std::env::args().any(|a| a == ARGUMENTO_OCULTA) {
                ventana::abrir(app.handle(), None);
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("no se pudo iniciar Guía ATM10");

    app.run(|_, evento| {
        // Sin código de salida es que se cerró la última ventana: el programa sigue en la bandeja
        if let RunEvent::ExitRequested { api, code: None, .. } = evento {
            api.prevent_exit();
        }
    });
}

fn quitar_script() {
    let carpeta = |variable| std::env::var_os(variable).map(PathBuf::from).unwrap_or_default();
    let ajustes = match std::env::var_os("GUIA_ATM10_AJUSTES") {
        Some(ruta) => ruta.into(),
        None => carpeta("APPDATA").join("dev.guiaatm10.app"),
    };
    let instancias = carpeta("USERPROFILE").join(r"curseforge\minecraft\Instances");
    conexion::quitar_de_todas(&Ajustes::leer(&ajustes.join("ajustes.json")), &instancias);
}

fn bandeja(app: &AppHandle) -> tauri::Result<()> {
    let estado = app.state::<Estado>();
    let abrir = MenuItem::with_id(app, "abrir", "Abrir", true, None::<&str>)?;
    let encima = CheckMenuItem::with_id(
        app,
        "encima",
        "Siempre encima",
        true,
        estado.ajustes().siempre_encima,
        None::<&str>,
    )?;
    let salir = MenuItem::with_id(app, "salir", "Salir", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&abrir, &encima, &PredefinedMenuItem::separator(app)?, &salir])?;
    let _ = estado.casilla_encima.set(encima);

    let mut icono = TrayIconBuilder::with_id("bandeja").tooltip("Guía ATM10");
    if let Some(imagen) = app.default_window_icon() {
        icono = icono.icon(imagen.clone());
    }
    icono
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, evento| match evento.id().as_ref() {
            "abrir" => ventana::abrir(app, None),
            "encima" => {
                let activo = !app.state::<Estado>().ajustes().siempre_encima;
                let _ = ventana::siempre_encima(app, activo);
            }
            "salir" => ventana::salir(app),
            _ => {}
        })
        .on_tray_icon_event(|icono, evento| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = evento
            {
                ventana::abrir(icono.app_handle(), None);
            }
        })
        .build(app)?;
    Ok(())
}

/// Protocolo `icono`: `http://icono.localhost/<clave>` devuelve una imagen de `iconos.db`, y
/// `http://icono.localhost/mc/<ruta>`, un recurso de la interfaz (letra, marcos, sonidos y fondos).
fn icono(app: &AppHandle, peticion: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let ruta = peticion.uri().path().trim_start_matches('/');
    let clave = percent_encoding::percent_decode_str(ruta).decode_utf8_lossy();
    let estado = app.state::<Estado>();
    // Este es el hilo de la ventana: si se están cambiando los datos no puede quedarse esperando
    let Ok(_paso) = estado.cambio.try_read() else {
        let mut ocupado = Response::new(Vec::new());
        *ocupado.status_mut() = tauri::http::StatusCode::SERVICE_UNAVAILABLE;
        ocupado.headers_mut().insert("Cache-Control", tauri::http::HeaderValue::from_static("no-store"));
        return ocupado;
    };
    let imagen = match clave.strip_prefix("mc/") {
        Some(ruta) => Ok(preparacion::recurso(&estado.carpeta_datos, ruta)
            .map(|(tipo, datos)| (tipo.to_string(), datos))),
        None => estado.iconos.usar_con_paso(|c| datos::icono(c, &clave)),
    };
    // «no-cache» no quita la caché de la página abierta, pero al recargarla vuelve a pedir todo: así, tras
    // preparar los datos de nuevo, no salen las imágenes de antes
    let (codigo, tipo, cache, cuerpo) =
        match imagen {
            Ok(Some((tipo, imagen))) => (200, tipo, "no-cache", imagen),
            Ok(None) => (404, "text/plain".into(), "no-store", Vec::new()),
            Err(error) => (500, "text/plain; charset=utf-8".into(), "no-store", error.into_bytes()),
        };
    Response::builder()
        .status(codigo)
        .header("Content-Type", tipo)
        .header("Cache-Control", cache)
        .header("Access-Control-Allow-Origin", "*")
        .body(cuerpo)
        .unwrap_or_default()
}
