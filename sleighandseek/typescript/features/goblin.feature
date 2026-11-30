Feature: Goblin behavior

Scenario: goblin-setup priority 10
Given side is goblin
And phase is goblin_setup
When always
Then use default starts and no roadblocks

Scenario: goblin-transit priority 10
Given side is goblin
And phase is move
When unit is in transit
Then stay

Scenario: goblin-no-target priority 20
Given side is goblin
And phase is move
When unit has no legal targets
Then stay

Scenario: goblin-default priority 100
Given side is goblin
And phase is move
When always
Then choose first legal target or stay
