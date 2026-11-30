Feature: Goblin

Scenario: Block shortcuts and cover the map
  Given side is goblin
  When phase is goblin_setup
  Then select detour-cover
  And shortlist = 70

Scenario: Assign public slots and avoid proven decoys in small teams
  Given side is goblin
  When phase is movement
  Then select public-empty-assignment
  And exits = 4
  And depth = 3
  And endgame = 100
  And loop = 3
  And inertia = 1.2
  And max_empty_elves = 2

Scenario: Cover early exits
  Given side is goblin
  When phase is contain
  Then select spread
  And late = 1
  And early = 0.25
  And crowd = 5

Scenario: Intercept committed movement
  Given side is goblin
  When phase is intercept
  Then select cut-off
  And late = 1.5
  And early = 0.45
  And crowd = 3

Scenario: Chase observed loops
  Given side is goblin
  When phase is sweep
  Then select follow-loop
  And late = 0.8
  And early = 0.6
  And crowd = 4

Scenario: Apply late close pressure
  Given side is goblin
  When phase is finish
  Then select close-in
  And late = 0.9
  And early = 0.4
  And crowd = 2
