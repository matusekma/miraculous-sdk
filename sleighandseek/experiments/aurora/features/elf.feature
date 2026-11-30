Feature: Elf

Scenario: Balanced compact routes
  Given side is elf
  When phase is loadout
  Then select balanced-insertion
  And balance = 0.55
  And sacrifice = 0.35

Scenario: Do not reveal private routes
  Given side is elf
  When phase is slow_tiles
  Then select concealed-clear

Scenario: Deliver before pressure arrives
  Given side is elf
  When phase is elf_starts
  Then select adaptive-start
  And safety = 0.7
  And territory = 8
  And team_min = 2
  And team_max = 2
  And territory_gain = 150
  And territory_cost = 40

Scenario: Switch by cargo threat terrain and clock
  Given side is elf
  When phase is movement
  Then select catch-budget
  And threat = 9
  And heavy = 8
  And endgame = 100
  And stalled = 14
  And candidates = 4
  And expansions = 1500
  And loss = 30

Scenario: Exploit open delivery windows
  Given side is elf
  When phase is cruise
  Then select deliver
  And risk = 6
  And horizon = 20
  And reversal = 1

Scenario: Preserve valuable cargo
  Given side is elf
  When phase is evade
  Then select preserve
  And risk = 10
  And horizon = 22
  And reversal = 1.5

Scenario: Finish reachable deliveries
  Given side is elf
  When phase is sprint
  Then select cash-out
  And risk = 4
  And horizon = 12
  And reversal = 0.5

Scenario: Break repeated route traps
  Given side is elf
  When phase is recover
  Then select break-loop
  And risk = 6
  And horizon = 14
  And reversal = 8

Scenario: Price distinct timed threats and escape territory
  Given side is elf
  When phase is routing
  Then select finite-loss-breakthrough
  And catch = 6
  And horizon = 8
  And slack = 2
  And escape = 12
  And trap = 1
