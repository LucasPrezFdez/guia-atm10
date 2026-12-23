; Al actualizar, la página «Ya está instalado» propone desinstalar antes la versión anterior. Eso borraba los
; datos preparados y «Iniciar con Windows», y lo hace el desinstalador que ya está en el PC, no este. Por
; eso, si hay otra versión, se activa el modo de actualización de Tauri: se elija lo que se elija en esa
; página, se instala encima sin desinstalar nada. Con la misma versión, «Desinstalar» sigue siendo real.
!define MUI_CUSTOMFUNCTION_GUIINIT ConservarAlActualizar
Var EncimaDeOtra

!macro NSIS_HOOK_PREFINISHPAGE
  Function ConservarAlActualizar
    Push $0
    ReadRegStr $0 SHCTX "${UNINSTKEY}" "DisplayVersion"
    ${If} $0 != ""
    ${AndIf} $0 != "${VERSION}"
      StrCpy $UpdateMode 1
      StrCpy $EncimaDeOtra 1
    ${EndIf}
    Pop $0
  FunctionEnd
!macroend

!macro NSIS_HOOK_PREINSTALL
  ; Esa página ya ha pasado: lo demás (accesos directos) va como en cualquier instalación
  ${If} $EncimaDeOtra = 1
    StrCpy $UpdateMode 0
  ${EndIf}
  ; Al instalar encima, un tutorial o un generador que ya no existe se quedaría y se seguiría usando
  RMDir /r "$INSTDIR\generador\tools"
  RMDir /r "$INSTDIR\generador\tutoriales"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; La versión 0.1.0 llevaba los datos junto al programa
  Delete "$INSTDIR\datos\atm10.db"
  Delete "$INSTDIR\datos\iconos.db"
  RMDir "$INSTDIR\datos"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Al desinstalar de verdad se quita el script de Minecraft, solo si es el nuestro. Lo hace el propio
  ; programa, que sabe en qué carpetas lo ha puesto.
  ${If} $UpdateMode <> 1
    ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --quitar-script'
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Los datos preparados, los ajustes y los guardados solo los borra Tauri, si se marca la casilla de borrar
  ; los datos de la aplicación
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "${PRODUCTNAME}"
  ${EndIf}
!macroend
