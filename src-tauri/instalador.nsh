!macro NSIS_HOOK_POSTINSTALL
  ; La versión 0.1.0 llevaba los datos junto al programa
  Delete "$INSTDIR\datos\atm10.db"
  Delete "$INSTDIR\datos\iconos.db"
  RMDir "$INSTDIR\datos"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Al desinstalar (no al actualizar) se quitan «Iniciar con Windows» y los datos sacados de ATM10
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${PRODUCTNAME}"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "${PRODUCTNAME}"
    RMDir /r "$LOCALAPPDATA\${BUNDLEID}\datos"
    RMDir /r "$LOCALAPPDATA\${BUNDLEID}\datos.nuevos"
    RMDir /r "$LOCALAPPDATA\${BUNDLEID}\datos.viejos"
    Delete "$LOCALAPPDATA\${BUNDLEID}\preparacion.log"
  ${EndIf}
!macroend
