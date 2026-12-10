; Windows installer hooks (ARCHITECTURE §5.7).
; Adds a firewall rule so friends on the same private network can join a race.
; It only works when the installer runs as administrator. Otherwise Windows asks
; "Allow access?" the first time a room is opened, which does the same thing.

!macro NSIS_HOOK_POSTINSTALL
  nsExec::Exec 'netsh advfirewall firewall add rule name="Q Typing Booster" dir=in action=allow program="$INSTDIR\${MAINBINARYNAME}.exe" enable=yes profile=private'
  Pop $0
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Q Typing Booster" program="$INSTDIR\${MAINBINARYNAME}.exe"'
  Pop $0
!macroend
