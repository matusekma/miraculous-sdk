Feature: Goblin

Scenario: Block shortcuts and cover the map
  Given side is goblin
  When phase is goblin_setup
  Then select detour-cover
  And shortlist = 70

Scenario: Assign public slots and avoid publicly proven decoys
  Given side is goblin
  When phase is movement
  Then select territory-assignment
  And exits = 4
  And depth = 3
  And endgame = 100
  And loop = 3
  And inertia = 1.2
  And max_empty_elves = 4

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

Scenario: Exclude decoys only after a public failed catch
  Given side is goblin
  When phase is inference
  Then select node-and-crossing-evidence

Scenario: Cut weighted public escape territory cooperatively
  Given side is goblin
  When phase is territory
  Then select weighted-cut
  And passes = 2
  And solo_ahead = 2.5
  And ahead = 8
  And ahead_span = 3
  And proximity = 20
  And catch = 10000
  And approach = 0.02
