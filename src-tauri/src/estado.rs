//! Lo que comparten las órdenes, la ventana y el hilo que vigila la partida.

use crate::{generador::Marcha, vigilancia::Aviso};
use guia_atm10::{
    ajustes::Ajustes,
    conexion,
    datos::Base,
    partida::Seguimiento,
    preparacion,
};
use rusqlite::Connection;
use std::{
    path::{Path, PathBuf},
    sync::{atomic::AtomicU32, mpsc::Sender, Arc, Mutex, MutexGuard, OnceLock, RwLock},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{menu::CheckMenuItem, AppHandle, Manager, Wry};

pub struct Estado {
    /// Lo que se ha sacado del ATM10 de esta persona: bases de datos y recursos de la interfaz.
    pub carpeta_datos: PathBuf,
    /// Donde están Node, los generadores y los tutoriales.
    pub generador: PathBuf,
    pub marcha: Mutex<Marcha>,
    pub datos: Fuente,
    pub iconos: Fuente,
    /// Cerrado para todos mientras se cambian los datos viejos por los nuevos.
    pub cambio: Arc<RwLock<()>>,
    pub partida: Mutex<Seguimiento>,
    pub interfaz: Mutex<Interfaz>,
    /// Evita que dos avisos a la vez creen dos ventanas.
    pub apertura: Mutex<()>,
    pub avisos: Sender<Aviso>,
    /// Cuenta los cambios de foco, para saber si en estos segundos ha habido otro.
    pub cambios_foco: AtomicU32,
    pub casilla_encima: OnceLock<CheckMenuItem<Wry>>,
    ajustes: Mutex<Ajustes>,
    ruta_ajustes: PathBuf,
    instancias: PathBuf,
    encontrada: Mutex<Option<PathBuf>>,
}

/// Base de datos que nadie puede reabrir mientras se cambia su carpeta: abierta, Windows no la deja mover.
pub struct Fuente {
    base: Base,
    cambio: Arc<RwLock<()>>,
}

impl Fuente {
    /// Si se están cambiando los datos, espera. No vale para el hilo de la ventana.
    pub fn usar<T>(&self, f: impl FnOnce(&Connection) -> rusqlite::Result<T>) -> Result<T, String> {
        let _paso = self.cambio.read().unwrap();
        self.base.usar(f)
    }

    /// Para quien ya tiene el paso de `Estado::cambio`.
    pub fn usar_con_paso<T>(&self, f: impl FnOnce(&Connection) -> rusqlite::Result<T>) -> Result<T, String> {
        self.base.usar(f)
    }

    pub fn cerrar(&self) {
        self.base.cerrar();
    }
}

/// Situación de la página: hasta que llama a `lista()` no puede recibir eventos.
#[derive(Default)]
pub struct Interfaz {
    pub lista: bool,
    pub pendiente: Option<String>,
}

impl Estado {
    pub fn nuevo(app: &AppHandle, avisos: Sender<Aviso>) -> tauri::Result<Self> {
        // Las dos variables de entorno sirven para probar sin tocar los datos ni los ajustes reales
        let datos = match std::env::var_os("GUIA_ATM10_DATOS") {
            Some(ruta) => ruta.into(),
            None if cfg!(debug_assertions) => Path::new(env!("CARGO_MANIFEST_DIR")).join("../datos"),
            None => app.path().app_local_data_dir()?.join("datos"),
        };
        let generador = if cfg!(debug_assertions) {
            Path::new(env!("CARGO_MANIFEST_DIR")).join("..")
        } else {
            app.path().resource_dir()?.join("generador")
        };
        let carpeta_ajustes = match std::env::var_os("GUIA_ATM10_AJUSTES") {
            Some(ruta) => ruta.into(),
            None => app.path().app_config_dir()?,
        };
        let ruta_ajustes = carpeta_ajustes.join("ajustes.json");
        preparacion::recuperar(&datos);
        let cambio = Arc::new(RwLock::new(()));
        let fuente = |nombre| Fuente { base: Base::nueva(datos.join(nombre)), cambio: cambio.clone() };
        Ok(Self {
            // Node no entiende las rutas que empiezan por «\\?\»
            generador: sin_prefijo(generador),
            marcha: Mutex::default(),
            datos: fuente("atm10.db"),
            iconos: fuente("iconos.db"),
            cambio,
            carpeta_datos: datos,
            partida: Mutex::new(Seguimiento::nuevo(ahora())),
            interfaz: Mutex::default(),
            apertura: Mutex::default(),
            avisos,
            cambios_foco: AtomicU32::new(0),
            casilla_encima: OnceLock::new(),
            ajustes: Mutex::new(Ajustes::leer(&ruta_ajustes)),
            ruta_ajustes,
            instancias: app.path().home_dir()?.join(r"curseforge\minecraft\Instances"),
            encontrada: Mutex::default(),
        })
    }

    pub fn ajustes(&self) -> Ajustes {
        self.ajustes.lock().unwrap().clone()
    }

    pub fn cambiar(&self, f: impl FnOnce(&mut Ajustes)) -> Result<(), String> {
        let mut ajustes: MutexGuard<Ajustes> = self.ajustes.lock().unwrap();
        f(&mut ajustes);
        ajustes
            .guardar(&self.ruta_ajustes)
            .map_err(|e| format!("No se pudieron guardar los ajustes: {e}"))
    }

    /// Carpeta de ATM10 y si la eligió el usuario. La búsqueda automática se hace una sola vez.
    pub fn instancia(&self) -> (Option<PathBuf>, bool) {
        let sirve = |r: &PathBuf| r.join("kubejs").is_dir();
        if let Some(elegida) = self.ajustes().instancia.map(PathBuf::from).filter(sirve) {
            return (Some(elegida), true);
        }
        let mut encontrada = self.encontrada.lock().unwrap();
        if !encontrada.as_ref().is_some_and(sirve) {
            *encontrada = conexion::buscar(&self.instancias);
        }
        (encontrada.clone(), false)
    }

    /// Al quedarse sin ventana ya no hacen falta las bases de datos.
    pub fn soltar_memoria(&self) {
        self.datos.cerrar();
        self.iconos.cerrar();
    }
}

fn sin_prefijo(ruta: PathBuf) -> PathBuf {
    match ruta.to_str().and_then(|r| r.strip_prefix(r"\\?\")) {
        Some(r) if !r.starts_with("UNC") => r.into(),
        _ => ruta,
    }
}

/// Hora actual en milisegundos, como la escribe el juego.
pub fn ahora() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}
