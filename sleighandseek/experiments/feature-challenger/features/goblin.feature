Feature: Goblin

Scenario: Close shortcut roads without disconnecting the map
  Given side is goblin
  When phase is goblin_setup
  Then select shortcut-control

Scenario: Intercept arrivals and coordinate exit coverage
  Given side is goblin
  When phase is movement
  Then select timed-interception
  And exits = 4
  And crowd = 8
