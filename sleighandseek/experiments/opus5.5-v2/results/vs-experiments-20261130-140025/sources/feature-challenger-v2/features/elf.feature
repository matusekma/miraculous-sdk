Feature: Elf

Scenario: Split territories and sacrifice isolated cargo
  Given side is elf
  When phase is loadout
  Then select bisected-cargo
  And remoteness = 0.35

Scenario: Keep the road surface private
  Given side is elf
  When phase is slow_tiles
  Then select clear-roads

Scenario: Maximize safe opening deliveries
  Given side is elf
  When phase is elf_starts
  Then select prefix-race
  And depth = 3
  And safety = 0.8
  And burst = 1
  And spacing = 8

Scenario: Exchange sacrificial gifts for delivery progress
  Given side is elf
  When phase is movement
  Then select loss-budget
  And loss = 70
  And risk = 18
  And reaction = 5
  And horizon = 24
  And reversal = 2
  And onward = 0.2
  And persistence = 0.97
  And escape = 14
