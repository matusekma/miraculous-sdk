Feature: Elf behavior

Scenario: elf-loadout priority 10
Given side is elf
And phase is loadout
When always
Then distribute gifts round-robin by gift id

Scenario: elf-slow-tiles priority 10
Given side is elf
And phase is slow_tiles
When always
Then place no slow tiles

Scenario: elf-starts priority 10
Given side is elf
And phase is elf_starts
When always
Then use default starts

Scenario: elf-transit priority 10
Given side is elf
And phase is move
When unit is in transit
Then stay

Scenario: elf-no-target priority 20
Given side is elf
And phase is move
When unit has no legal targets
Then stay

Scenario: elf-default priority 100
Given side is elf
And phase is move
When always
Then choose first legal target or stay
