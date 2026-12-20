//! Lanza los generadores (Node, incluido en el instalador) y va contando a la ventana cómo van.

use crate::estado::Estado;
use guia_atm10::preparacion;
use serde::{Deserialize, Serialize};
use std::{
    fs::{self, File},
    io::{BufRead, BufReader},
    os::windows::process::CommandExt,
    path::Path,
    process::{Command, Stdio},
    thread,
};
use tauri::{AppHandle, Emitter, Manager};

const SIN_CONSOLA: u32 = 0x0800_0000;
/// Los procesos que abra heredan la prioridad: así no le quitan procesador al juego.
const PRIORIDAD_BAJA: u32 = 0x0000_4000;

/// Cómo va la preparación que hay en marcha, o cómo acabó la última.
#[derive(Default, Clone)]
pub struct Marcha {
    activa: bool,
    texto: String,
    parte: f64,
    error: Option<String>,
}

/// Lo que ve la interfaz.
#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Situacion {
    lista: bool,
    en_marcha: bool,
    texto: String,
    parte: f64,
    error: Option<String>,
    instancia: Option<String>,
    /// Versión de ATM10 instalada ahora, para saber si los datos se han quedado antiguos.
    version: Option<String>,
}

/// Cada línea que escribe `preparar.mjs`.
#[derive(Deserialize, Default)]
#[serde(default)]
struct Linea {
    texto: Option<String>,
    parte: Option<f64>,
    error: Option<String>,
}

pub fn situacion(estado: &Estado) -> Situacion {
    let m = estado.marcha.lock().unwrap().clone();
    let instancia = estado.instancia().0;
    Situacion {
        lista: preparacion::lista(&estado.carpeta_datos),
        en_marcha: m.activa,
        texto: m.texto,
        parte: m.parte,
        error: m.error,
        version: instancia.as_deref().and_then(preparacion::version),
        instancia: instancia.map(|i| i.to_string_lossy().into_owned()),
    }
}

fn contar(app: &AppHandle, f: impl FnOnce(&mut Marcha)) {
    let estado = app.state::<Estado>();
    f(&mut estado.marcha.lock().unwrap());
    let _ = app.emit("preparacion", situacion(&estado));
}

/// Empieza en otro hilo. Si ya hay una en marcha, no hace nada.
pub fn empezar(app: &AppHandle) -> Result<(), String> {
    let estado = app.state::<Estado>();
    let instancia = estado.instancia().0.ok_or("Primero elige la carpeta de All the Mods 10.")?;
    {
        let mut m = estado.marcha.lock().unwrap();
        if m.activa {
            return Ok(());
        }
        *m = Marcha { activa: true, texto: "Empezando".into(), ..Default::default() };
    }
    let app = app.clone();
    thread::spawn(move || {
        contar(&app, |_| {});
        let error = trabajar(&app, &instancia).err();
        contar(&app, |m| *m = Marcha { error, ..Default::default() });
    });
    Ok(())
}

fn trabajar(app: &AppHandle, instancia: &Path) -> Result<(), String> {
    let estado = app.state::<Estado>();
    let datos = &estado.carpeta_datos;
    let nuevos = preparacion::provisional(datos);
    let no_se_pudo = |e: std::io::Error| format!("No se pudo preparar la carpeta de la guía: {e}");
    preparacion::borrar(&nuevos).map_err(no_se_pudo)?;
    fs::create_dir_all(&nuevos).map_err(no_se_pudo)?;
    let registro = datos.with_file_name("preparacion.log");

    let node = estado.generador.join("node.exe");
    let mut orden = Command::new(if node.is_file() { node } else { "node".into() });
    orden
        .arg(estado.generador.join("tools").join("preparar.mjs"))
        .env("ATM10_DESDE_APP", "1")
        .env("ATM10_INSTANCIA", instancia)
        .env("ATM10_SALIDA", &nuevos)
        .env_remove("NODE_OPTIONS")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(File::create(&registro).map_err(no_se_pudo)?)
        .creation_flags(SIN_CONSOLA | PRIORIDAD_BAJA);
    let mut proceso =
        orden.spawn().map_err(|e| format!("No se pudo poner en marcha la preparación: {e}"))?;

    // La entrada se queda abierta mientras viva la app: si se cierra, el generador también para
    let _entrada = proceso.stdin.take();
    let mut error = None;
    for linea in BufReader::new(proceso.stdout.take().unwrap()).lines().map_while(Result::ok) {
        let Ok(l) = serde_json::from_str::<Linea>(&linea) else { continue };
        if l.error.is_some() {
            error = l.error;
        } else if let (Some(texto), Some(parte)) = (l.texto, l.parte) {
            contar(app, |m| (m.texto, m.parte) = (texto, parte));
        }
    }
    let bien = proceso.wait().is_ok_and(|s| s.success());
    if !bien || !preparacion::lista(&nuevos) {
        let _ = preparacion::borrar(&nuevos);
        return Err(format!(
            "{} Los detalles están en {}",
            error.as_deref().unwrap_or("La preparación se ha parado antes de terminar."),
            registro.display()
        ));
    }
    contar(app, |m| (m.texto, m.parte) = ("Últimos retoques".into(), 1.0));
    estado.soltar_memoria();
    preparacion::estrenar(datos).map_err(no_se_pudo)
}
