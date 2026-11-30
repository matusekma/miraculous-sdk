Feature: Elf

Scenario: Assign compact delivery routes
  Given side is elf
  When phase is loadout
  Then select clustered-routes

Scenario: Reveal no delivery spine through snow
  Given side is elf
  When phase is slow_tiles
  Then select secret-clear

Scenario: Start with a safe delivery burst
  Given side is elf
  When phase is elf_starts
  Then select burst-safe
  And safety = 0.65

Scenario: Evade interception through open roads
  Given side is elf
  When phase is movement
  Then select temporal-evasion
  And risk = 18
  And horizon = 24
  And reversal = 2
