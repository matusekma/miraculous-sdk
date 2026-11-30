Feature: Goblin

Scenario: Remove parallel shortcuts cumulatively
  Given side is goblin
  When phase is goblin_setup
  Then select cumulative-cuts
  And candidates = 100
  And samples = 32
  And traffic = 0.4
  And repeat = 0.5

Scenario: Pressure the rear and seal forward gates
  Given side is goblin
  When phase is movement
  Then select gate-swarm
  And horizon = 30
  And beam = 24
  And crowd = 8
  And lateness = 2
  And early = 0.1
  And travel = 0.3
  And forward = 3
  And visits = 0.1
  And certainty = 16
  And decay = 0.15
  And containment_elves = 1
