//! La ventana: se crea al abrir, se destruye al cerrar y recuerda dónde estaba.

use crate::estado::{Estado, Interfaz};
use guia_atm10::ajustes::Geometria;
use serde_json::json;
use std::{sync::atomic::Ordering, thread, time::Duration};
use tauri::{
    webview::{NewWindowResponse, PageLoadEvent},
    window::Color,
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, Window,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2Controller, ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
};
use windows_core::Interface;

pub const PRINCIPAL: &str = "main";
/// Se ve mientras carga la página; es el mismo color que pone la interfaz.
const FONDO: Color = Color(23, 25, 29, 255);
/// Los de fábrica de wry y los nuestros. Sin gráfica baja de 136 a 110 MB (pantalla de recetas a
/// 1280x820) y no se la quita a Minecraft; a cambio, maximizada en 2560x1392 va algo menos fluida.
const NAVEGADOR: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection \
    --autoplay-policy=no-user-gesture-required \
    --disable-gpu --disable-lcd-text --js-flags=--optimize-for-size,--max-semi-space-size=1";
/// Tiempo sin foco antes de pedir al navegador que suelte memoria.
const SIN_FOCO: Duration = Duration::from_secs(20);

/// Abre la ventana o la trae al frente y, si hay `objeto`, pide a la interfaz que lo enseñe.
/// Va en un hilo aparte porque crear ventanas dentro de un evento bloquea el programa en Windows.
pub fn abrir(app: &AppHandle, objeto: Option<String>) {
    let app = app.clone();
    thread::spawn(move || {
        let estado = app.state::<Estado>();
        let _turno = estado.apertura.lock().unwrap();
        // De paso se comprueba si el pack se ha actualizado y se ha llevado el script
        let _ = estado.avisos.send(crate::vigilancia::Aviso::Revisar);

        let Some(ventana) = app.get_webview_window(PRINCIPAL) else {
            *estado.interfaz.lock().unwrap() = Interfaz { lista: false, pendiente: objeto };
            if let Err(e) = crear(&app) {
                eprintln!("No se pudo crear la ventana: {e}");
            }
            return;
        };
        if let Some(objeto) = objeto {
            let mut interfaz = estado.interfaz.lock().unwrap();
            if interfaz.lista {
                let _ = app.emit("abrir", json!({ "objeto": objeto }));
            } else {
                interfaz.pendiente = Some(objeto);
            }
        }
        let _ = ventana.unminimize();
        let _ = ventana.show();
        let _ = ventana.set_focus();
    });
}

/// Para el atajo: si la ventana está delante la cierra, y si no, la abre o la trae al frente.
fn alternar(app: &AppHandle) {
    match app.get_webview_window(PRINCIPAL) {
        Some(v) if v.is_focused().unwrap_or(false) => {
            let _ = v.close();
        }
        _ => abrir(app, None),
    }
}

fn crear(app: &AppHandle) -> tauri::Result<()> {
    let ajustes = app.state::<Estado>().ajustes();
    let ventana = WebviewWindowBuilder::new(app, PRINCIPAL, WebviewUrl::App("index.html".into()))
        .title("Guía ATM10")
        .inner_size(1280.0, 820.0)
        .min_inner_size(960.0, 640.0)
        .center()
        .decorations(false)
        .shadow(true)
        .visible(false)
        .background_color(FONDO)
        .additional_browser_args(NAVEGADOR)
        .always_on_top(ajustes.siempre_encima)
        .disable_drag_drop_handler()
        .on_navigation(|url| {
            // La página es siempre la nuestra: ningún enlace puede sacar la ventana de ahí
            url.scheme() == "tauri"
                || matches!(url.host_str(), Some("tauri.localhost"))
                || (cfg!(debug_assertions) && url.host_str() == Some("localhost"))
        })
        .on_new_window(|_, _| NewWindowResponse::Deny)
        .on_page_load(|ventana, carga| {
            if carga.event() == PageLoadEvent::Started {
                ventana.state::<Estado>().interfaz.lock().unwrap().lista = false;
            }
        })
        .build()?;
    if let Some(g) = ajustes.ventana {
        colocar(&ventana, g)?;
    }
    ventana.show()?;
    ventana.set_focus()
}

/// Deja la ventana donde estaba, salvo que ese monitor ya no esté conectado.
fn colocar(ventana: &WebviewWindow, g: Geometria) -> tauri::Result<()> {
    let centro = PhysicalPosition::new(g.x + g.ancho as i32 / 2, g.y + 20);
    let a_la_vista = ventana.available_monitors()?.iter().any(|m| {
        let (p, t) = (m.position(), m.size());
        (p.x..p.x + t.width as i32).contains(&centro.x) && (p.y..p.y + t.height as i32).contains(&centro.y)
    });
    if a_la_vista {
        // Primero la posición: al cambiar de monitor, Windows puede reajustar el tamaño
        ventana.set_position(PhysicalPosition::new(g.x, g.y))?;
        ventana.set_size(PhysicalSize::new(g.ancho, g.alto))?;
    }
    if g.maximizada {
        ventana.maximize()?;
    }
    Ok(())
}

/// Mientras se juega con la ventana a la vista, el navegador deja libres unos 15 MB. Al volver a
/// ella recupera lo que necesite.
pub fn al_cambiar_foco(ventana: &Window, dentro: bool) {
    let app = ventana.app_handle().clone();
    let cambio = app.state::<Estado>().cambios_foco.fetch_add(1, Ordering::Relaxed) + 1;
    if dentro {
        return ahorrar_memoria(&app, false);
    }
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(SIN_FOCO).await;
        let sin_cambios = app.state::<Estado>().cambios_foco.load(Ordering::Relaxed) == cambio;
        let fuera = app.get_webview_window(PRINCIPAL).is_some_and(|v| !v.is_focused().unwrap_or(true));
        if sin_cambios && fuera {
            ahorrar_memoria(&app, true);
        }
    });
}

fn ahorrar_memoria(app: &AppHandle, ahorrar: bool) {
    let nivel = if ahorrar {
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
    } else {
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
    };
    let poner = move |control: ICoreWebView2Controller| unsafe {
        control.CoreWebView2()?.cast::<ICoreWebView2_19>()?.SetMemoryUsageTargetLevel(nivel)
    };
    if let Some(v) = app.get_webview_window(PRINCIPAL) {
        // Si la versión de WebView2 es antigua y no lo admite, no pasa nada
        let _ = v.with_webview(move |w| drop(poner(w.controller())));
    }
}

/// Guarda el tamaño y la posición. Maximizada, conserva los de antes de maximizar.
pub fn recordar(ventana: &Window) {
    if ventana.is_minimized().unwrap_or(false) {
        return;
    }
    let estado = ventana.state::<Estado>();
    let maximizada = ventana.is_maximized().unwrap_or(false);
    let (Ok(p), Ok(t)) = (ventana.outer_position(), ventana.inner_size()) else { return };
    let ahora = Geometria { x: p.x, y: p.y, ancho: t.width, alto: t.height, maximizada };
    let _ = estado.cambiar(|a| {
        a.ventana = Some(match a.ventana {
            Some(antes) if maximizada => Geometria { maximizada, ..antes },
            _ => ahora,
        })
    });
}

pub fn salir(app: &AppHandle) {
    if let Some(v) = app.get_webview_window(PRINCIPAL) {
        recordar(&v.as_ref().window());
    }
    app.exit(0);
}

pub fn siempre_encima(app: &AppHandle, activo: bool) -> Result<(), String> {
    let estado = app.state::<Estado>();
    if let Some(v) = app.get_webview_window(PRINCIPAL) {
        v.set_always_on_top(activo).map_err(|e| e.to_string())?;
    }
    if let Some(casilla) = estado.casilla_encima.get() {
        let _ = casilla.set_checked(activo);
    }
    // Para que el botón de la interfaz cambie también cuando se toca desde la bandeja
    let _ = app.emit("encima", activo);
    estado.cambiar(|a| a.siempre_encima = activo)
}

/// Registra el atajo global. Vacío = ninguno.
pub fn poner_atajo(app: &AppHandle, teclas: &str) -> Result<(), String> {
    let atajos = app.global_shortcut();
    let _ = atajos.unregister_all();
    if teclas.is_empty() {
        return Ok(());
    }
    atajos
        .on_shortcut(teclas, |app, _, evento| {
            if evento.state() == ShortcutState::Pressed {
                alternar(app);
            }
        })
        .map_err(|_| {
            format!("No se puede usar el atajo «{teclas}»: no es válido o ya lo usa otro programa.")
        })
}
