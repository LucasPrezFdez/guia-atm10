//! Iniciar con Windows, en la bandeja. Se apunta en el registro del usuario, con el mismo nombre
//! que el producto, para que el desinstalador lo borre.

use crate::ARGUMENTO_OCULTA;
use windows_registry::{Result, CURRENT_USER};

const NOMBRE: &str = "Guía ATM10";
const ARRANQUE: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
/// Aquí apunta el Administrador de tareas lo que el usuario desactiva desde allí.
const PERMITIDOS: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";

pub fn activo() -> bool {
    let apuntado = CURRENT_USER.open(ARRANQUE).and_then(|c| c.get_string(NOMBRE)).is_ok();
    let desactivado = CURRENT_USER
        .open(PERMITIDOS)
        .and_then(|c| c.get_value(NOMBRE))
        .is_ok_and(|v| v.first().is_some_and(|b| b & 1 == 1));
    apuntado && !desactivado
}

pub fn poner(activo: bool) -> Result<()> {
    let clave = CURRENT_USER.create(ARRANQUE)?;
    if activo {
        let programa = std::env::current_exe().unwrap_or_default();
        clave.set_string(NOMBRE, format!("\"{}\" {ARGUMENTO_OCULTA}", programa.display()))?;
        // Si estaba desactivado desde el Administrador de tareas, manda lo último que se pide
        if let Ok(permitidos) = CURRENT_USER.create(PERMITIDOS) {
            let _ = permitidos.remove_value(NOMBRE);
        }
    } else if clave.get_string(NOMBRE).is_ok() {
        clave.remove_value(NOMBRE)?;
    }
    Ok(())
}
