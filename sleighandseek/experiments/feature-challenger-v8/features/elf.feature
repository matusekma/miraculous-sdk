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

Scenario: Mode routing limits
  Given side is elf
  When phase is movement
  Then select mode-routing
  And candidates = 4
  And expansions = 1500
  And loss = 30

Scenario: Empty cargo draws pursuit
  Given side is elf
  When phase is mode_selector
  Then select decoy
  And priority = 10
  And algorithm = decoy-separation
  And metric cargo = 0
  And fallback = false

Scenario: Close the delivery clock
  Given side is elf
  When phase is mode_selector
  Then select sprint
  And priority = 20
  And algorithm = catch-budget
  And metric remaining <= 100
  And fallback = false

Scenario: Close a nearby delivery clock
  Given side is elf
  When phase is mode_selector
  Then select sprint
  And priority = 21
  And algorithm = catch-budget
  And metric goal_time_ratio <= 1.8
  And fallback = false

Scenario: Recover repeated routes
  Given side is elf
  When phase is mode_selector
  Then select recover
  And priority = 30
  And algorithm = catch-budget
  And metric stalled >= 14
  And fallback = false

Scenario: Preserve threatened cargo
  Given side is elf
  When phase is mode_selector
  Then select evade
  And priority = 40
  And algorithm = catch-budget
  And metric threat_margin <= 9
  And fallback = false

Scenario: Preserve detoured cargo
  Given side is elf
  When phase is mode_selector
  Then select evade
  And priority = 50
  And algorithm = catch-budget
  And metric detour >= 1.4
  And metric danger <= 18
  And fallback = false

Scenario: Deliver by default
  Given side is elf
  When phase is mode_selector
  Then select cruise
  And priority = 100
  And algorithm = catch-budget
  And fallback = true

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
