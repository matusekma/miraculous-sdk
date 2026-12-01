CLASS zcl_elf DEFINITION PUBLIC.
  PUBLIC SECTION.
    TYPES: BEGIN OF parameters, risk TYPE f, horizon TYPE f, reversal TYPE f, END OF parameters.
    TYPES: BEGIN OF candidate, gift TYPE i, node TYPE i, distance TYPE f, onward TYPE f, rank TYPE f, END OF candidate.
    DATA graph TYPE REF TO zcl_graph.
    DATA hunter TYPE REF TO zcl_graph.
    DATA destinations TYPE zcl_types=>destinations.
    DATA t_max TYPE f.
    DATA memory TYPE zcl_types=>memories.
    DATA modes TYPE zcl_types=>modes.
    DATA opponent_previous TYPE zcl_types=>mappings.
    DATA aggression TYPE f.
    DATA expansions TYPE i.
    DATA truncated TYPE i.
    METHODS constructor IMPORTING graph TYPE REF TO zcl_graph hunter TYPE REF TO zcl_graph dests TYPE zcl_types=>destinations t_max TYPE f.
    METHODS observe IMPORTING obs TYPE zcl_types=>observation.
    METHODS crossing IMPORTING source TYPE i edge TYPE zcl_types=>edge goblins TYPE zcl_types=>positions RETURNING VALUE(result) TYPE f.
    METHODS decoy IMPORTING unit TYPE zcl_types=>position obs TYPE zcl_types=>observation danger TYPE zcl_types=>floats RETURNING VALUE(result) TYPE i.
    METHODS moves IMPORTING obs TYPE zcl_types=>observation RETURNING VALUE(result) TYPE zcl_types=>ints.
    METHODS penalty IMPORTING source TYPE i u TYPE i edge TYPE zcl_types=>edge goblins TYPE zcl_types=>positions danger TYPE zcl_types=>floats
      nodes TYPE zcl_types=>ints mode TYPE string parameters TYPE parameters RETURNING VALUE(result) TYPE f.
    CLASS-METHODS elf_mode IMPORTING cargo TYPE i danger TYPE f remaining TYPE f nearest TYPE f stalled TYPE i detour TYPE f slow TYPE f aggression TYPE f RETURNING VALUE(result) TYPE string.
    CLASS-METHODS params IMPORTING mode TYPE string RETURNING VALUE(result) TYPE parameters.
ENDCLASS.
CLASS zcl_elf IMPLEMENTATION.
  METHOD constructor.
    me->graph = graph. me->hunter = hunter. destinations = dests. me->t_max = t_max.
  ENDMETHOD.
  METHOD elf_mode.
    IF cargo = 0. result = 'decoy'.
    ELSEIF remaining <= nmax( val1 = zcl_config=>e_movement_endgame val2 = nearest * CONV f( '1.8' ) ). result = 'sprint'.
    ELSEIF stalled >= zcl_config=>e_movement_stalled. result = 'recover'.
    ELSEIF danger <= zcl_config=>e_movement_threat + nmin( val1 = CONV f( 4 ) val2 = slow / 3 )
      + COND f( WHEN cargo >= zcl_config=>e_movement_heavy THEN 2 ELSE 0 ) + aggression * 3
      OR ( detour > CONV f( '1.4' ) AND danger < zcl_config=>e_movement_threat * 2 ). result = 'evade'.
    ELSE. result = 'cruise'. ENDIF.
  ENDMETHOD.
  METHOD params.
    CASE mode.
      WHEN 'cruise'. result = VALUE #( risk = zcl_config=>e_cruise_risk horizon = zcl_config=>e_cruise_horizon reversal = zcl_config=>e_cruise_reversal ).
      WHEN 'evade'. result = VALUE #( risk = zcl_config=>e_evade_risk horizon = zcl_config=>e_evade_horizon reversal = zcl_config=>e_evade_reversal ).
      WHEN 'recover'. result = VALUE #( risk = zcl_config=>e_recover_risk horizon = zcl_config=>e_recover_horizon reversal = zcl_config=>e_recover_reversal ).
      WHEN 'sprint'. result = VALUE #( risk = zcl_config=>e_sprint_risk horizon = zcl_config=>e_sprint_horizon reversal = zcl_config=>e_sprint_reversal ).
    ENDCASE.
  ENDMETHOD.
  METHOD crossing.
    LOOP AT goblins INTO DATA(g).
      IF g-destroy_timer > 0. CONTINUE. ENDIF.
      IF g-node = edge-to. result = result + zcl_config=>e_movement_loss * CONV f( '0.6' ). ENDIF.
      IF g-in_transit = abap_false. CONTINUE. ENDIF.
      IF g-frm = edge-to AND g-to = source. result = result + zcl_config=>e_movement_loss. ENDIF.
      IF g-to = edge-to.
        DATA(gap) = abs( zcl_types=>remaining( g ) - edge-weight ).
        IF gap <= 1. result = result + zcl_config=>e_movement_loss * CONV f( '0.6' ).
        ELSEIF gap <= 3. result = result + 25. ENDIF.
      ENDIF.
      IF g-to = source AND zcl_types=>remaining( g ) <= 1. result = result + 30. ENDIF.
    ENDLOOP.
  ENDMETHOD.
  METHOD observe.
    DATA approaches TYPE i. DATA changed TYPE i.
    LOOP AT obs-goblins INTO DATA(g).
      DATA(node) = zcl_types=>endpoint( g ).
      READ TABLE opponent_previous ASSIGNING FIELD-SYMBOL(<previous>) WITH KEY idx = g-idx.
      IF sy-subrc = 0.
        IF <previous>-node <> node AND g-destroy_timer = 0.
          DATA(old_distance) = zcl_types=>inf. DATA(new_distance) = zcl_types=>inf.
          LOOP AT obs-elves INTO DATA(e).
            old_distance = nmin( val1 = old_distance val2 = hunter->distance( u = <previous>-node v = zcl_types=>endpoint( e ) ) ).
            new_distance = nmin( val1 = new_distance val2 = hunter->distance( u = node v = zcl_types=>endpoint( e ) ) ).
          ENDLOOP.
          IF new_distance < old_distance. approaches = approaches + 1. ENDIF.
          changed = changed + 1.
        ENDIF.
        <previous>-node = node.
      ELSE. APPEND VALUE #( idx = g-idx node = node ) TO opponent_previous. ENDIF.
    ENDLOOP.
    IF changed <> 0. aggression = CONV f( '0.85' ) * aggression + CONV f( '0.15' ) * approaches / changed. ENDIF.
  ENDMETHOD.
  METHOD decoy.
    result = -1. DATA(best) = - zcl_types=>inf.
    DATA loaded TYPE zcl_types=>positions.
    LOOP AT obs-elves INTO DATA(e).
      IF e-idx <> unit-idx AND zcl_types=>gifts( cargo = obs-carrying idx = e-idx ) IS NOT INITIAL. APPEND e TO loaded. ENDIF.
    ENDLOOP.
    LOOP AT unit-legal_targets INTO DATA(next).
      DATA(separation) = CONV f( 0 ).
      IF loaded IS NOT INITIAL.
        separation = zcl_types=>inf.
        LOOP AT loaded INTO e. separation = nmin( val1 = separation val2 = hunter->distance( u = zcl_types=>endpoint( e ) v = next ) ). ENDLOOP.
      ENDIF.
      DATA(score) = separation - nmin( val1 = CONV f( 30 ) val2 = danger[ next + 1 ] ) * CONV f( '0.3' ).
      IF score > best. best = score. result = next. ENDIF.
    ENDLOOP.
  ENDMETHOD.
  METHOD penalty.
    DATA(source_distance) = graph->distance( u = source v = u ).
    DATA(elapsed) = source_distance + edge-weight. DATA(gap) = danger[ edge-to + 1 ] - elapsed.
    DATA(attenuation) = exp( - source_distance / parameters-horizon ).
    result = parameters-risk * exp( - nmax( val1 = CONV f( 0 ) val2 = gap ) / 5 ) * attenuation.
    IF u = source.
      result = result + crossing( source = source edge = edge goblins = goblins ).
      IF edge-to = zcl_types=>last( nodes = nodes offset = 2 ). result = result + parameters-reversal. ENDIF.
      IF mode = 'recover'.
        DATA(visits) = 0. LOOP AT nodes INTO DATA(n) WHERE table_line = edge-to. visits = visits + 1. ENDLOOP.
        result = result + visits * 5.
      ENDIF.
      DATA(escapes) = 0.
      LOOP AT graph->adj[ edge-to + 1 ]-values INTO DATA(next).
        IF next-to <> source AND danger[ next-to + 1 ] > edge-weight + next-weight + 1. escapes = escapes + 1. ENDIF.
      ENDLOOP.
      IF escapes = 0 AND danger[ edge-to + 1 ] <= edge-weight + 3. result = result + parameters-risk * CONV f( '0.75' ). ENDIF.
    ENDIF.
  ENDMETHOD.
  METHOD moves.
    observe( obs ). expansions = 0.
    DATA(danger) = zcl_types=>fs( count = graph->n value = zcl_types=>inf ).
    LOOP AT obs-goblins INTO DATA(g).
      DATA(endpoint) = zcl_types=>endpoint( g ). DATA(delay) = zcl_types=>remaining( g ) + g-destroy_timer.
      DO graph->n TIMES.
        DATA(node) = sy-index - 1.
        danger[ node + 1 ] = nmin( val1 = danger[ node + 1 ] val2 = delay + hunter->distance( u = endpoint v = node ) - COND i( WHEN node <> endpoint THEN 1 ELSE 0 ) ).
      ENDDO.
    ENDLOOP.
    LOOP AT obs-my INTO DATA(unit).
      IF unit-node = -1 OR unit-legal_targets IS INITIAL. APPEND -1 TO result. CONTINUE. ENDIF.
      DATA(source) = unit-node. DATA(gifts) = zcl_types=>gifts( cargo = obs-carrying idx = unit-idx ).
      READ TABLE memory ASSIGNING FIELD-SYMBOL(<memory>) WITH KEY idx = unit-idx.
      IF sy-subrc <> 0.
        APPEND VALUE #( idx = unit-idx cargo = lines( gifts ) last_progress = obs-tick target = -1 ) TO memory ASSIGNING <memory>.
      ENDIF.
      IF <memory>-cargo <> lines( gifts ). <memory>-cargo = lines( gifts ). <memory>-last_progress = obs-tick. ENDIF.
      IF zcl_types=>last( <memory>-nodes ) <> source.
        APPEND source TO <memory>-nodes. IF lines( <memory>-nodes ) > 10. DELETE <memory>-nodes INDEX 1. ENDIF.
      ENDIF.
      IF gifts IS INITIAL.
        zcl_types=>set_mode( EXPORTING idx = unit-idx value = 'decoy' CHANGING modes = modes ).
        APPEND decoy( unit = unit obs = obs danger = danger ) TO result. CONTINUE.
      ENDIF.
      DATA candidates TYPE STANDARD TABLE OF candidate WITH EMPTY KEY. CLEAR candidates.
      LOOP AT gifts INTO DATA(gift).
        node = zcl_types=>destination( dests = destinations gift = gift ).
        DATA(distance) = graph->distance( u = source v = node ). DATA(onward) = zcl_types=>inf.
        LOOP AT gifts INTO DATA(other) WHERE table_line <> gift.
          onward = nmin( val1 = onward val2 = graph->distance( u = node v = zcl_types=>destination( dests = destinations gift = other ) ) ).
        ENDLOOP.
        IF onward = zcl_types=>inf. onward = 0. ENDIF.
        DATA(rank) = distance + CONV f( '0.12' ) * onward - COND f( WHEN gift = <memory>-target THEN CONV f( '1.5' ) ELSE 0 ).
        APPEND VALUE #( gift = gift node = node distance = distance onward = onward rank = rank ) TO candidates.
      ENDLOOP.
      SORT candidates STABLE BY rank gift.
      DATA(nearest) = candidates[ 1 ]. DATA(slow) = zcl_types=>inf.
      LOOP AT unit-legal_targets INTO DATA(next). slow = nmin( val1 = slow val2 = graph->weight( u = source v = next ) ). ENDLOOP.
      DATA(mode) = elf_mode( cargo = lines( gifts ) danger = danger[ source + 1 ] remaining = t_max - obs-tick nearest = nearest-distance
        stalled = obs-tick - <memory>-last_progress detour = nearest-distance / nmax( val1 = CONV f( 1 ) val2 = hunter->distance( u = source v = nearest-node ) ) slow = slow aggression = aggression ).
      zcl_types=>set_mode( EXPORTING idx = unit-idx value = mode CHANGING modes = modes ).
      DATA(parameters) = params( mode ).
      DATA(routes) = zcl_timed=>routes( graph = graph hunter = hunter goblins = obs-goblins source = source legal = unit-legal_targets
        back = zcl_types=>last( nodes = <memory>-nodes offset = 2 ) reversal = parameters-reversal limit = CONV i( zcl_config=>e_movement_expansions ) ).
      expansions = expansions + routes-expansions.
      DATA(best) = zcl_types=>inf. DATA(choice) = -1. DATA(target) = <memory>-target.
      LOOP AT candidates INTO DATA(candidate).
        IF routes-time[ candidate-node + 1 ] > t_max - obs-tick OR routes-cost[ candidate-node + 1 ] = zcl_types=>inf. CONTINUE. ENDIF.
        DATA(first) = routes-first[ candidate-node + 1 ].
        IF NOT line_exists( unit-legal_targets[ table_line = first ] ). CONTINUE. ENDIF.
        DATA(losses) = zcl_timed=>first_catches( source = source next = first goblins = obs-goblins weight = graph->weight( u = source v = first ) ).
        DATA(gift_index) = 0.
        LOOP AT gifts INTO gift. IF gift = candidate-gift. gift_index = sy-tabix - 1. EXIT. ENDIF. ENDLOOP.
        IF gift_index < losses. CONTINUE. ENDIF.
        DATA(escapes) = 0. node = 0.
        WHILE node < graph->n AND escapes < zcl_config=>e_routing_escape.
          DATA(arrival) = routes-time[ candidate-node + 1 ] + graph->distance( u = candidate-node v = node ).
          IF arrival < danger[ node + 1 ]. escapes = escapes + 1. ENDIF. node = node + 1.
        ENDWHILE.
        DATA(score) = routes-cost[ candidate-node + 1 ] + ( zcl_config=>e_routing_escape - escapes ) * zcl_config=>e_routing_trap
          + COND f( WHEN mode = 'sprint' THEN 0 ELSE candidate-onward * CONV f( '0.12' ) ) - COND f( WHEN candidate-gift = <memory>-target THEN CONV f( '1.5' ) ELSE 0 ).
        IF score < best. best = score. choice = first. target = candidate-gift. ENDIF.
      ENDLOOP.
      IF choice <> -1. <memory>-target = target. APPEND choice TO result. CONTINUE. ENDIF.
      truncated = truncated + 1.
      " Frozen catch-budget falls back to bounded landmark A*, not all-goal search.
      DATA penalties TYPE zcl_types=>matrix. CLEAR penalties.
      DO graph->n TIMES.
        DATA(u) = sy-index - 1. DATA(row) = VALUE zcl_types=>frow( values = zcl_types=>fs( graph->n ) ).
        LOOP AT graph->adj[ u + 1 ]-values INTO DATA(edge).
          row-values[ edge-to + 1 ] = penalty( source = source u = u edge = edge goblins = obs-goblins danger = danger nodes = <memory>-nodes mode = mode parameters = parameters ).
        ENDLOOP.
        APPEND row TO penalties.
      ENDDO.
      best = zcl_types=>inf. target = nearest-gift.
      LOOP AT candidates INTO candidate TO CONV i( zcl_config=>e_movement_candidates ).
        IF candidate-node = source. choice = -1. EXIT. ENDIF.
        IF candidate-distance > t_max - obs-tick. CONTINUE. ENDIF.
        DATA(route) = graph->astar( source = source goal = candidate-node legal = unit-legal_targets penalty = penalties limit = CONV i( zcl_config=>e_movement_expansions ) ).
        expansions = expansions + route-expansions.
        IF route-complete = abap_false. truncated = truncated + 1. CONTINUE. ENDIF.
        score = route-cost + COND f( WHEN mode = 'sprint' THEN 0 ELSE candidate-onward * CONV f( '0.12' ) ).
        IF candidate-gift = <memory>-target. score = score * CONV f( '0.96' ). ENDIF.
        IF score < best AND line_exists( unit-legal_targets[ table_line = route-first ] ). best = score. choice = route-first. target = candidate-gift. ENDIF.
      ENDLOOP.
      " The original returns immediately (without changing target) when a fallback goal is the source.
      IF candidate-node = source. APPEND -1 TO result. CONTINUE. ENDIF.
      IF choice = -1.
        LOOP AT graph->adj[ source + 1 ]-values INTO edge.
          IF NOT line_exists( unit-legal_targets[ table_line = edge-to ] ). CONTINUE. ENDIF.
          score = edge-weight + graph->distance( u = edge-to v = nearest-node ) + penalties[ source + 1 ]-values[ edge-to + 1 ].
          IF score < best. best = score. choice = edge-to. ENDIF.
        ENDLOOP.
      ENDIF.
      <memory>-target = target. APPEND choice TO result.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.
