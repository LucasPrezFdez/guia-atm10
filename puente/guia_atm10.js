// Puente de la app «Guía ATM10» con la partida.
//
// Qué hace: mientras juegas, apunta en local/guia-atm10/partida.json (dentro de la carpeta
// del juego) tu vida, posición, inventario y misiones completadas, para que la app las enseñe.
// También añade la tecla F6, que abre en la app el objeto que tienes bajo el ratón o en la mano.
// Se cambia en Opciones > Controles > «Guía ATM10».
//
// Quién lo ha puesto: la app «Guía ATM10», al pulsar en «Conectar con Minecraft».
// Se puede borrar sin problema: no toca la partida, ni los mods, ni el servidor.
//
// Qué NO hace: no se conecta a internet, no manda nada al servidor, no apunta la dirección
// del servidor (solo el nombre que tiene en tu lista) y no mira a otros jugadores.

;(function () {
  let RUTA = 'local/guia-atm10/partida.json'
  let TECLA = 'key.guia_atm10.abrir'
  let CATEGORIA = 'key.categories.guia_atm10'
  let F6 = 295

  let TICKS_ENTRE_LECTURAS = 20
  let LATIDO_MS = 10000
  let MISIONES_MS = 30000
  // Las misiones se repasan a trozos para que no se note ni un tirón.
  let MISIONES_POR_TICK = 200
  // Andar no cuenta como cambio hasta alejarse tanto; el latido pone al día el resto.
  let BLOQUES_DE_CAMBIO = 5
  let ANDANDO_MS = 5000
  let FALLOS_MAXIMOS = 3
  // Si no se puede escribir (un antivirus, una copia de seguridad), se prueba cada 4 s y, si sigue igual,
  // cada 30. La app da la partida por cerrada a los 15 s sin noticias.
  let REINTENTO_MS = 4000
  let REINTENTO_LARGO_MS = 30000

  // ---------------------------------------------------------------- Protección
  // Cada parte falla por su cuenta: al tercer fallo seguido se apaga hasta salir del mundo,
  // y solo se avisa en el registro la primera vez. La escritura no se apaga nunca: espera y reintenta.

  function crearParte(nombre) {
    return { nombre: nombre, fallos: 0, apagada: false, avisada: false }
  }

  let partes = {
    ciclo: crearParte('la partida'),
    jugador: crearParte('los datos del jugador'),
    inventario: crearParte('el inventario'),
    misiones: crearParte('las misiones'),
    tecla: crearParte('la tecla de la guía'),
    jei: crearParte('el objeto señalado en JEI'),
    archivo: crearParte('el archivo de la partida'),
  }

  // Los errores graves de Java (un método que desaparece al actualizar un mod, por ejemplo) se
  // saltan el «try/catch» de los scripts y llenarían el registro. Por eso las acciones se lanzan
  // desde un CompletableFuture: las ejecuta aquí mismo, en el acto, y atrapa cualquier fallo.
  let LISTO = Java.loadClass('java.util.concurrent.CompletableFuture').completedFuture(null)

  function intentar(parte, accion) {
    if (parte.apagada) return false
    let intento = LISTO.thenRun(accion)
    if (!intento.isCompletedExceptionally()) {
      parte.fallos = 0
      return true
    }
    parte.fallos++
    if (parte.fallos >= FALLOS_MAXIMOS) apagar(parte, intento.exceptionNow())
    return false
  }

  function apagar(parte, motivo) {
    parte.apagada = true
    if (parte.avisada) return
    parte.avisada = true
    console.warn('Guía ATM10: se deja de usar ' + parte.nombre + '. ' + motivo)
  }

  function rearmar() {
    for (let nombre in partes) {
      partes[nombre].fallos = 0
      partes[nombre].apagada = false
    }
  }

  // ---------------------------------------------------------------- Clases del juego
  // Se cargan la primera vez que hacen falta.

  let clases = {}

  function clase(nombre) {
    if (!clases[nombre]) clases[nombre] = Java.loadClass(nombre)
    return clases[nombre]
  }

  // ---------------------------------------------------------------- Estado

  let dentro = false
  let ticks = 0
  let cambiado = false
  let movido = false
  let ultimaEscritura = 0
  let fallosAlEscribir = 0
  let esperarHasta = 0
  let mundo = null
  let quien = null
  let datos = null
  let firmaDatos = ''
  let posEscrita = [0, 0, 0]
  let inventario = []
  let firmaInventario = ''
  let misiones = null
  let firmaMisiones = ''
  let repaso = null
  let repasoPendiente = true
  let ultimoRepaso = 0
  let pedido = null
  let tecla = null
  let teclaAbajo = false

  function redondear(numero, escala) {
    return Math.round(numero * escala) / escala
  }

  // ---------------------------------------------------------------- Jugador

  // En la lista de servidores hay quien deja la dirección como nombre: en ese caso no se apunta.
  function nombreDeServidor(servidor) {
    let nombre = String(servidor.name || '').replace(/§./g, '').trim()
    let direccion = String(servidor.ip || '').toLowerCase().replace(/:\d+$/, '')
    let esDireccion =
      (direccion !== '' && nombre.toLowerCase().indexOf(direccion) >= 0) ||
      /\d{1,3}(\.\d{1,3}){3}/.test(nombre) ||
      /^([\w-]+\.)+[a-z]{2,}(:\d+)?$/i.test(nombre)
    return nombre === '' || esDireccion ? 'Servidor' : nombre
  }

  function leerMundo(mc) {
    let local = mc.getSingleplayerServer()
    if (local) return { tipo: 'local', nombre: String(local.getWorldData().getLevelName()) }
    let servidor = mc.getCurrentServer()
    return { tipo: 'servidor', nombre: servidor ? nombreDeServidor(servidor) : 'Servidor' }
  }

  function leerJugador(mc, jugador) {
    if (!quien) quien = { nombre: String(jugador.getGameProfile().getName()), uuid: String(jugador.getUuid()) }
    if (!mundo) mundo = leerMundo(mc)
    let sitio = jugador.blockPosition()
    datos = {
      dimension: String(mc.level.getDimension()),
      pos: [sitio.getX(), sitio.getY(), sitio.getZ()],
      vida: redondear(jugador.getHealth(), 10),
      vidaMax: redondear(jugador.getMaxHealth(), 10),
      hambre: jugador.getFoodData().getFoodLevel(),
      armadura: jugador.getArmorValue(),
      nivel: jugador.experienceLevel,
      exp: redondear(jugador.experienceProgress, 1000),
      ranura: jugador.getInventory().selected,
    }
    let firma = ''
    for (let campo in datos) if (campo !== 'pos') firma += datos[campo] + '|'
    movido = seHaMovido()
    if (firma === firmaDatos) return
    firmaDatos = firma
    cambiado = true
  }

  function seHaMovido() {
    for (let i = 0; i < 3; i++) if (Math.abs(datos.pos[i] - posEscrita[i]) >= BLOQUES_DE_CAMBIO) return true
    return false
  }

  // ---------------------------------------------------------------- Inventario

  // Primero se mira qué hay en cada hueco, que es barato. Los nombres, que cuestan más,
  // solo se piden si algo ha cambiado o en el latido (por si se ha renombrado algo en un yunque).
  function leerInventario(jugador, latido) {
    let bolsa = jugador.getInventory()
    let filas = []
    let pilas = []
    let firma = ''
    let mirar = (lista, primerHueco) => {
      let cuantas = lista.size()
      for (let i = 0; i < cuantas; i++) {
        let pila = lista.get(i)
        if (pila.isEmpty()) continue
        let fila = { h: primerHueco + i, id: String(pila.getId()), n: pila.getCount() }
        firma += fila.h + ' ' + fila.id + ' ' + fila.n + ';'
        filas.push(fila)
        pilas.push(pila)
      }
    }
    mirar(bolsa.items, 0)
    mirar(bolsa.armor, 100)
    mirar(bolsa.offhand, 150)
    if (firma === firmaInventario && !latido) return
    for (let i = 0; i < filas.length; i++) filas[i].nombre = String(pilas[i].getHoverName().getString())
    inventario = filas
    firmaInventario = firma
    cambiado = true
  }

  // ---------------------------------------------------------------- Misiones

  function empezarRepaso(ahora) {
    let Archivo = clase('dev.ftb.mods.ftbquests.client.ClientQuestFile')
    // Al entrar, el servidor tarda un momento en mandar las misiones.
    if (!Archivo.exists()) return
    let archivo = Archivo.getInstance()
    let equipo = archivo.selfTeamData
    if (!equipo) return
    repasoPendiente = false
    ultimoRepaso = ahora
    repaso = { equipo: equipo, capitulos: archivo.getAllChapters(), capitulo: 0, mision: 0, hechas: [], total: 0 }
  }

  // Devuelve si hay algo nuevo que contar.
  function seguirRepaso() {
    let r = repaso
    let quedan = MISIONES_POR_TICK
    while (r.capitulo < r.capitulos.size()) {
      let lista = r.capitulos.get(r.capitulo).getQuests()
      while (r.mision < lista.size()) {
        if (quedan-- <= 0) return false
        let mision = lista.get(r.mision++)
        // El pack marca con «arr» unas misiones ocultas que solo llevan el aviso de derechos.
        if (mision.hasTag('arr')) continue
        r.total++
        if (r.equipo.isCompleted(mision)) r.hechas.push(String(mision.getCodeString()))
      }
      r.capitulo++
      r.mision = 0
    }
    repaso = null
    let firma = r.total + ' ' + r.hechas.join()
    if (firma === firmaMisiones) return false
    firmaMisiones = firma
    misiones = { hechas: r.hechas, total: r.total }
    cambiado = true
    return true
  }

  let escuchando = false

  // FTB Quests avisa al completar una misión. Aquí solo se levanta la mano: en un mundo propio
  // el aviso llega desde otro hilo, así que no se lee nada.
  function escucharMisiones() {
    if (escuchando) return
    let SEGUIR = clase('dev.architectury.event.EventResult').pass()
    clase('dev.ftb.mods.ftbquests.events.ObjectCompletedEvent').QUEST.register(() => {
      repasoPendiente = true
      return SEGUIR
    })
    escuchando = true
  }

  // ---------------------------------------------------------------- Tecla

  function anadirTecla(registro) {
    let Tecla = clase('net.minecraft.client.KeyMapping')
    registro.register(new Tecla(TECLA, F6, CATEGORIA))
  }

  // Al arrancar, cuando el juego registra las teclas de todos los mods: así guarda la que elija
  // el jugador. Se aprovecha para escuchar las misiones, porque antes de este momento los mods
  // aún se están cargando en varios hilos a la vez.
  intentar(partes.tecla, () => {
    NativeEvents.onEvent(clase('net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent'), (evento) => {
      intentar(partes.tecla, () => anadirTecla(evento))
      intentar(partes.misiones, escucharMisiones)
    })
  })

  ClientEvents.lang('en_us', (evento) => {
    intentar(partes.tecla, () => {
      evento.add('guia_atm10', CATEGORIA, 'Guía ATM10')
      evento.add('guia_atm10', TECLA, 'Ver objeto en la guía')
    })
  })

  function buscarTecla(mc) {
    let todas = mc.options.keyMappings
    for (let i = 0; i < todas.length; i++) if (todas[i].getName() == TECLA) return todas[i]
    return null
  }

  function prepararTecla(mc) {
    tecla = buscarTecla(mc)
    if (tecla) return
    // El script se ha puesto con el juego ya abierto: la tecla se añade sobre la marcha.
    let Registro = clase('net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent')
    anadirTecla(new Registro(mc.options))
    tecla = buscarTecla(mc)
  }

  function runtimeDeJei() {
    return clase('mezz.jei.common.Internal').getOptionalJeiRuntime().orElse(null)
  }

  // Si el jugador ha puesto una letra en vez de F6, no debe saltar mientras escribe.
  function escribiendo(pantalla) {
    let codigo = tecla.getKey().getValue()
    if (codigo < 32 || codigo > 255) return false
    let foco = pantalla.getFocused()
    if (foco instanceof clase('net.minecraft.client.gui.components.EditBox') && foco.canConsumeInput()) return true
    let enJei = false
    intentar(partes.jei, () => {
      let jei = runtimeDeJei()
      enJei = !!jei && jei.getIngredientListOverlay().hasKeyboardFocus()
    })
    return enJei
  }

  function senaladoEnJei() {
    let jei = runtimeDeJei()
    if (!jei) return null
    let OBJETO = clase('mezz.jei.api.constants.VanillaTypes').ITEM_STACK
    return (
      jei.getIngredientListOverlay().getIngredientUnderMouse(OBJETO) ||
      jei.getBookmarkOverlay().getIngredientUnderMouse(OBJETO) ||
      jei.getRecipesGui().getIngredientUnderMouse(OBJETO).orElse(null)
    )
  }

  function objetoSenalado(mc, jugador) {
    let pantalla = mc.screen
    if (!pantalla) return jugador.getMainHandItem()
    if (escribiendo(pantalla)) return null
    if (pantalla instanceof clase('net.minecraft.client.gui.screens.inventory.AbstractContainerScreen')) {
      let hueco = pantalla.getSlotUnderMouse()
      if (hueco && hueco.hasItem()) return hueco.getItem()
    }
    let pila = null
    intentar(partes.jei, () => {
      pila = senaladoEnJei()
    })
    return pila
  }

  function mirarTecla(mc, jugador, ahora) {
    if (!tecla) prepararTecla(mc)
    let abajo = mc.isKeyMappingDown(tecla)
    let recienPulsada = abajo && !teclaAbajo
    teclaAbajo = abajo
    if (!recienPulsada) return false
    let pila = objetoSenalado(mc, jugador)
    if (!pila || pila.isEmpty()) return false
    pedido = { id: String(pila.getId()), t: ahora }
    cambiado = true
    return true
  }

  // ---------------------------------------------------------------- Escritura

  function escribir(ahora, jugando) {
    let estado = { v: 1, t: ahora, jugando: jugando, jugador: quien, mundo: mundo }
    for (let campo in datos) estado[campo] = datos[campo]
    estado.inventario = inventario
    // Hasta que el servidor las manda no se sabe cuáles hay hechas: «null», no una lista vacía.
    estado.misiones = misiones
    if (pedido) estado.pedido = pedido
    JsonIO.write(RUTA, estado)
    // Solo si ha salido bien: lo que no se haya podido apuntar sigue pendiente.
    ultimaEscritura = ahora
    posEscrita = datos.pos
    cambiado = false
    movido = false
  }

  // Un pedido o una misión recién completada (yaMismo) prueban aunque toque esperar.
  function guardar(ahora, yaMismo) {
    if (ahora < esperarHasta && !yaMismo) return
    let quieto = ahora - ultimaEscritura
    if (!cambiado && quieto < LATIDO_MS && !(movido && quieto >= ANDANDO_MS)) return
    let intento = LISTO.thenRun(() => escribir(ahora, true))
    if (!intento.isCompletedExceptionally()) {
      fallosAlEscribir = 0
      esperarHasta = 0
      return
    }
    fallosAlEscribir++
    esperarHasta = ahora + (fallosAlEscribir < FALLOS_MAXIMOS ? REINTENTO_MS : REINTENTO_LARGO_MS)
    if (fallosAlEscribir < FALLOS_MAXIMOS || partes.archivo.avisada) return
    partes.archivo.avisada = true
    console.warn('Guía ATM10: no se puede escribir ' + partes.archivo.nombre + '; se sigue probando. ' + intento.exceptionNow())
  }

  // ---------------------------------------------------------------- Ciclo

  function entrar() {
    dentro = true
    ticks = 0
    ultimaEscritura = 0
    fallosAlEscribir = 0
    esperarHasta = 0
    movido = false
    mundo = null
    quien = null
    datos = null
    firmaDatos = ''
    inventario = []
    firmaInventario = ''
    misiones = null
    firmaMisiones = ''
    repaso = null
    repasoPendiente = true
    teclaAbajo = false
    // Solo hace algo si el script se ha puesto o recargado con el juego ya abierto.
    intentar(partes.misiones, escucharMisiones)
  }

  function ciclo(mc, jugador) {
    if (!jugador || !mc.level) return
    if (!dentro) entrar()

    let ahora = Date.now()
    // Un pedido o una misión recién completada no esperan a la siguiente lectura.
    let yaMismo = false
    intentar(partes.tecla, () => {
      yaMismo = mirarTecla(mc, jugador, ahora)
    })
    if (repaso) {
      intentar(partes.misiones, () => {
        yaMismo = seguirRepaso() || yaMismo
      })
    }

    if (ticks++ % TICKS_ENTRE_LECTURAS !== 0 && !yaMismo) return
    let latido = ahora - ultimaEscritura >= LATIDO_MS
    intentar(partes.jugador, () => leerJugador(mc, jugador))
    intentar(partes.inventario, () => leerInventario(jugador, latido))
    if (!repaso && (repasoPendiente || ahora - ultimoRepaso >= MISIONES_MS)) {
      intentar(partes.misiones, () => empezarRepaso(ahora))
    }
    if (datos) guardar(ahora, yaMismo)
  }

  function salir() {
    if (dentro && datos) intentar(partes.archivo, () => escribir(Date.now(), false))
    dentro = false
    repaso = null
    rearmar()
  }

  ClientEvents.tick((evento) => {
    intentar(partes.ciclo, () => ciclo(evento.getClient(), evento.getPlayer()))
  })

  ClientEvents.loggedOut(() => salir())
})()
