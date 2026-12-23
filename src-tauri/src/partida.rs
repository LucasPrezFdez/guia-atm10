//! Seguimiento de `partida.json`, el archivo que escribe el script dentro del juego.

use serde_json::Value;
use std::time::Duration;

/// Sin noticias durante este tiempo, la partida se da por cerrada.
pub const CADUCA_MS: i64 = 15_000;

/// Qué ha cambiado al leer el archivo.
#[derive(Debug, Default, PartialEq)]
pub struct Novedad {
    pub cambio: bool,
    /// Objeto pedido con la tecla de la guía, solo si es una pulsación nueva.
    pub pedido: Option<String>,
}

pub struct Seguimiento {
    /// Último estado bueno, ya con `jugando` corregido si es viejo.
    estado: Option<Value>,
    t: i64,
    /// Momento de la última pulsación atendida. Empieza en la hora de arranque, para no
    /// responder a una pulsación de antes de abrir el programa.
    ultimo_pedido: i64,
}

impl Seguimiento {
    pub fn nuevo(ahora: i64) -> Self {
        Self { estado: None, t: 0, ultimo_pedido: ahora }
    }

    pub fn estado(&self) -> Option<&Value> {
        self.estado.as_ref()
    }

    /// Olvida la partida (al cambiar de instancia). Devuelve si había algo que olvidar.
    pub fn olvidar(&mut self) -> bool {
        self.t = 0;
        self.estado.take().is_some()
    }

    /// Lee lo que hay en el archivo. `None` si no es válido (se pilló a medio escribir).
    pub fn leer(&mut self, texto: &[u8], ahora: i64) -> Option<Novedad> {
        let mut nuevo: Value = serde_json::from_slice(texto).ok()?;
        let campos = nuevo.as_object_mut()?;
        let t = campos.get("t").and_then(hora)?;
        if reciente(t, ahora) {
            self.t = t;
        } else {
            self.t = 0;
            campos.insert("jugando".into(), Value::Bool(false));
        }

        let mut pedido = None;
        if let Some(p) = campos.get("pedido") {
            let cuando = p.get("t").and_then(hora).unwrap_or(0);
            if cuando > self.ultimo_pedido {
                self.ultimo_pedido = cuando;
                // Si el juego no pudo escribir a tiempo, abrir la ventana ahora ya no viene a cuento
                pedido = reciente(cuando, ahora).then_some(p).and_then(|p| Some(p.get("id")?.as_str()?.into()));
            }
        }

        let cambio = !self.estado.as_ref().is_some_and(|viejo| iguales(viejo, &nuevo));
        self.estado = Some(nuevo);
        Some(Novedad { cambio, pedido })
    }

    pub fn jugando(&self) -> bool {
        self.estado.as_ref().is_some_and(|e| e["jugando"] == Value::Bool(true))
    }

    /// Cuánto falta para dar la partida por cerrada; `None` si no hay ninguna en marcha.
    pub fn espera(&self, ahora: i64) -> Option<Duration> {
        self.jugando()
            .then(|| Duration::from_millis((self.t + CADUCA_MS - ahora).clamp(0, CADUCA_MS) as u64 + 1))
    }

    /// Cierra la partida si el juego lleva demasiado sin escribir. Devuelve si ha cambiado algo.
    pub fn caducar(&mut self, ahora: i64) -> bool {
        if !self.jugando() || reciente(self.t, ahora) {
            return false;
        }
        if let Some(e) = &mut self.estado {
            e["jugando"] = Value::Bool(false);
        }
        true
    }
}

/// Los números de un script pueden salir con decimales: `1766190000000.0` o `1.76619E12`.
fn hora(v: &Value) -> Option<i64> {
    v.as_i64().or_else(|| v.as_f64().map(|n| n as i64))
}

/// También vale con el reloj algo adelantado, pero una fecha muy futura no puede durar para siempre.
fn reciente(t: i64, ahora: i64) -> bool {
    (ahora.saturating_sub(t)).abs() <= CADUCA_MS
}

/// Compara dos estados sin mirar `t`, que cambia en cada escritura.
fn iguales(a: &Value, b: &Value) -> bool {
    match (a.as_object(), b.as_object()) {
        (Some(a), Some(b)) => {
            a.len() == b.len() && a.iter().all(|(k, v)| k == "t" || b.get(k) == Some(v))
        }
        _ => false,
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;

    const AHORA: i64 = 1_766_190_000_000;

    fn texto(t: i64, vida: i32, pedido: i64) -> Vec<u8> {
        format!(
            r#"{{"v":1,"t":{t},"jugando":true,"vida":{vida},"pedido":{{"id":"powah:crystal_nitro","t":{pedido}}}}}"#
        )
        .into_bytes()
    }

    #[test]
    fn solo_avisa_si_cambia_algo_mas_que_la_hora() {
        let mut s = Seguimiento::nuevo(AHORA);
        assert!(s.leer(&texto(AHORA, 20, 0), AHORA).unwrap().cambio);
        assert!(!s.leer(&texto(AHORA + 1000, 20, 0), AHORA + 1000).unwrap().cambio);
        assert!(s.leer(&texto(AHORA + 2000, 17, 0), AHORA + 2000).unwrap().cambio);
    }

    #[test]
    fn a_medio_escribir_o_invalido_se_ignora() {
        let mut s = Seguimiento::nuevo(AHORA);
        s.leer(&texto(AHORA, 20, 0), AHORA).unwrap();
        let entero = texto(AHORA + 1000, 5, 0);
        for corte in 0..entero.len() {
            assert_eq!(s.leer(&entero[..corte], AHORA + 1000), None, "cortado en {corte}");
        }
        assert_eq!(s.leer(b"[1,2]", AHORA), None);
        assert_eq!(s.leer(b"{\"v\":1}", AHORA), None);
        assert_eq!(s.leer(b"{\"t\":\"hoy\"}", AHORA), None);
        // se conserva lo último bueno
        assert_eq!(s.estado().unwrap()["vida"], 20);
        assert_eq!(s.estado().unwrap()["jugando"], true);
    }

    #[test]
    fn vieja_sale_cerrada() {
        let mut s = Seguimiento::nuevo(AHORA);
        s.leer(&texto(AHORA - CADUCA_MS - 1, 20, 0), AHORA).unwrap();
        assert_eq!(s.estado().unwrap()["jugando"], false);
        assert_eq!(s.espera(AHORA), None);
        // y con una fecha muy futura también
        s.leer(&texto(AHORA + 3_600_000, 20, 0), AHORA).unwrap();
        assert_eq!(s.estado().unwrap()["jugando"], false);
    }

    #[test]
    fn caduca_a_los_quince_segundos_y_avisa_una_vez() {
        let mut s = Seguimiento::nuevo(AHORA);
        assert_eq!(s.espera(AHORA), None);
        s.leer(&texto(AHORA, 20, 0), AHORA).unwrap();
        let espera = s.espera(AHORA + 5000).unwrap().as_millis() as i64;
        assert!((10_000..=10_100).contains(&espera));
        assert!(!s.caducar(AHORA + 14_000));
        assert!(s.caducar(AHORA + 5000 + espera));
        assert!(!s.caducar(AHORA + 30_000));
        assert_eq!(s.estado().unwrap()["jugando"], false);
        // si el juego vuelve a escribir, la partida sigue
        assert!(s.leer(&texto(AHORA + 40_000, 20, 0), AHORA + 40_000).unwrap().cambio);
        assert_eq!(s.estado().unwrap()["jugando"], true);
    }

    #[test]
    fn el_pedido_salta_una_vez_y_nunca_con_uno_viejo() {
        let mut s = Seguimiento::nuevo(AHORA);
        // pulsación de antes de abrir el programa
        assert_eq!(s.leer(&texto(AHORA, 20, AHORA - 2000), AHORA).unwrap().pedido, None);
        let n = s.leer(&texto(AHORA + 1000, 20, AHORA + 900), AHORA + 1000).unwrap();
        assert_eq!(n.pedido.as_deref(), Some("powah:crystal_nitro"));
        assert_eq!(s.leer(&texto(AHORA + 2000, 20, AHORA + 900), AHORA + 2000).unwrap().pedido, None);
        // una pulsación que llega con mucho retraso ya no abre nada
        let tarde = AHORA + 40_000;
        assert_eq!(s.leer(&texto(tarde, 20, AHORA + 2500), tarde).unwrap().pedido, None);
        // el mismo objeto pedido otra vez
        assert!(s.leer(&texto(AHORA + 3000, 20, AHORA + 2900), AHORA + 3000).unwrap().pedido.is_some());
    }

    #[test]
    fn horas_con_decimales() {
        let mut s = Seguimiento::nuevo(AHORA);
        let texto = br#"{"t":1.766190001E12,"jugando":true,"pedido":{"id":"a:b","t":1766190000500.0}}"#;
        let n = s.leer(texto, AHORA + 1000).unwrap();
        assert_eq!(n.pedido.as_deref(), Some("a:b"));
        assert_eq!(s.estado().unwrap()["jugando"], true);
    }

    #[test]
    fn el_ejemplo_del_puente_es_valido() {
        let mut s = Seguimiento::nuevo(0);
        s.leer(include_bytes!("../../puente/ejemplo-partida.json"), AHORA).unwrap();
        assert_eq!(s.estado().unwrap()["jugando"], true);
    }
}
