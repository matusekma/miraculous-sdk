CLASS zcl_goblin DEFINITION PUBLIC.
  PUBLIC SECTION.
    TYPES: BEGIN OF visit, node TYPE i, count TYPE i, END OF visit.
    TYPES tt_visits TYPE STANDARD TABLE OF visit WITH EMPTY KEY.
    TYPES: BEGIN OF track, idx TYPE i, nodes TYPE zcl_types=>ints, visits TYPE tt_visits, last_score_tick TYPE i, END OF track.
    TYPES tt_tracks TYPE STANDARD TABLE OF track WITH EMPTY KEY.
    TYPES: BEGIN OF task, elf TYPE i, node TYPE i, eta TYPE f, probability TYPE f, mode TYPE string, slot TYPE i, END OF task.
    TYPES tt_tasks TYPE STANDARD TABLE OF task WITH EMPTY KEY.
    TYPES: BEGIN OF allocation, idx TYPE i, task TYPE task, END OF allocation.
    TYPES tt_allocations TYPE STANDARD TABLE OF allocation WITH EMPTY KEY.
    TYPES: BEGIN OF state, task TYPE task, previous TYPE i, END OF state.
    TYPES tt_states TYPE STANDARD TABLE OF state WITH EMPTY KEY.
    TYPES: BEGIN OF field, elf TYPE zcl_types=>position, times TYPE zcl_types=>floats, weights TYPE zcl_types=>floats, END OF field.
    TYPES tt_fields TYPE STANDARD TABLE OF field WITH EMPTY KEY.
    DATA graph TYPE REF TO zcl_graph.
    DATA evader TYPE REF TO zcl_graph.
    DATA t_max TYPE f.
    DATA max_dwell TYPE f.
    DATA tracks TYPE tt_tracks.
    DATA previous_tasks TYPE zcl_types=>mappings.
    DATA modes TYPE zcl_types=>modes.
    DATA last_score TYPE i.
    DATA empty TYPE zcl_types=>ints.
    DATA previous TYPE zcl_types=>observation.
    DATA has_previous TYPE abap_bool.
    DATA territory_nodes TYPE zcl_types=>imatrix.
    DATA territory_other TYPE zcl_types=>floats.
    METHODS constructor IMPORTING graph TYPE REF TO zcl_graph evader TYPE REF TO zcl_graph t_max TYPE f max_dwell TYPE f.
    METHODS observe IMPORTING obs TYPE zcl_types=>observation.
    METHODS observe_empty IMPORTING obs TYPE zcl_types=>observation.
    METHODS tasks IMPORTING obs TYPE zcl_types=>observation RETURNING VALUE(result) TYPE tt_tasks.
    METHODS assign_tasks IMPORTING obs TYPE zcl_types=>observation tasks TYPE tt_tasks RETURNING VALUE(result) TYPE tt_allocations.
    METHODS territory_moves IMPORTING obs TYPE zcl_types=>observation assigned TYPE tt_allocations RETURNING VALUE(result) TYPE zcl_types=>ints.
    METHODS moves IMPORTING obs TYPE zcl_types=>observation RETURNING VALUE(result) TYPE zcl_types=>ints.
    CLASS-METHODS crossed IMPORTING before_elf TYPE zcl_types=>position elf TYPE zcl_types=>position before_goblin TYPE zcl_types=>position goblin TYPE zcl_types=>position RETURNING VALUE(result) TYPE abap_bool.
    CLASS-METHODS goblin_mode IMPORTING remaining TYPE f tick TYPE i repetitions TYPE i commitment TYPE f shortcut TYPE f RETURNING VALUE(result) TYPE string.
    CLASS-METHODS heading_weight IMPORTING visible TYPE i RETURNING VALUE(result) TYPE f.
ENDCLASS.
CLASS zcl_goblin IMPLEMENTATION.
  METHOD constructor.
    me->graph = graph. me->evader = evader. me->t_max = t_max. me->max_dwell = max_dwell. territory_other = zcl_types=>fs( graph->n ).
  ENDMETHOD.
  METHOD crossed.
    DATA(road) = COND zcl_types=>position( WHEN before_elf-in_transit = abap_true THEN before_elf ELSE elf ).
    DATA(opposite) = COND zcl_types=>position( WHEN before_goblin-in_transit = abap_true THEN before_goblin ELSE goblin ).
    result = abap_false.
    IF road-in_transit = abap_false OR opposite-in_transit = abap_false OR road-frm <> opposite-to OR road-to <> opposite-frm OR road-weight <> opposite-weight. RETURN. ENDIF.
    DATA(a0) = COND f( WHEN before_elf-in_transit = abap_true THEN before_elf-progress WHEN before_elf-node = road-frm THEN 0 ELSE -1 ).
    DATA(a1) = COND f( WHEN elf-in_transit = abap_true THEN elf-progress WHEN elf-node = road-to THEN road-weight ELSE -1 ).
    DATA(b0) = COND f( WHEN before_goblin-in_transit = abap_true THEN before_goblin-progress WHEN before_goblin-node = road-to THEN 0 ELSE -1 ).
    DATA(b1) = COND f( WHEN goblin-in_transit = abap_true THEN goblin-progress WHEN goblin-node = road-frm THEN road-weight ELSE -1 ).
    result = xsdbool( a0 >= 0 AND a1 >= a0 AND a1 - a0 = 1 AND b0 >= 0 AND b1 >= b0 AND b1 - b0 = 1 AND a0 + b0 <= road-weight AND a1 + b1 >= road-weight ).
  ENDMETHOD.
  METHOD goblin_mode.
    IF remaining <= zcl_config=>g_movement_endgame. result = 'finish'.
    ELSEIF repetitions >= zcl_config=>g_movement_loop. result = 'sweep'.
    ELSEIF tick > 25 AND ( commitment > 1 OR shortcut > 2 ). result = 'intercept'.
    ELSE. result = 'contain'. ENDIF.
  ENDMETHOD.
  METHOD heading_weight.
    result = zcl_config=>g_territory_solo_ahead + ( zcl_config=>g_territory_ahead - zcl_config=>g_territory_solo_ahead )
      * nmin( val1 = CONV f( 1 ) val2 = nmax( val1 = CONV f( 0 ) val2 = CONV f( visible - 1 ) ) / zcl_config=>g_territory_ahead_span ).
  ENDMETHOD.
  METHOD observe_empty.
    IF has_previous = abap_true AND obs-tick = previous-tick + 1.
      LOOP AT obs-elves INTO DATA(elf).
        READ TABLE previous-elves INTO DATA(before) WITH KEY idx = elf-idx. IF sy-subrc <> 0. CONTINUE. ENDIF.
        LOOP AT obs-goblins INTO DATA(goblin).
          READ TABLE previous-goblins INTO DATA(old) WITH KEY idx = goblin-idx.
          IF sy-subrc <> 0 OR old-destroy_timer <> 0 OR goblin-destroy_timer <> 0. CONTINUE. ENDIF.
          IF ( old-node <> -1 AND ( old-node = before-node OR old-node = elf-node ) ) OR
            ( goblin-node <> -1 AND ( goblin-node = before-node OR goblin-node = elf-node ) ) OR crossed( before_elf = before elf = elf before_goblin = old goblin = goblin ) = abap_true.
            IF NOT line_exists( empty[ table_line = elf-idx ] ). APPEND elf-idx TO empty. ENDIF.
          ENDIF.
        ENDLOOP.
      ENDLOOP.
    ENDIF.
    previous = obs. has_previous = abap_true.
  ENDMETHOD.
  METHOD observe.
    IF lines( obs-elves ) <= zcl_config=>g_movement_max_empty_elves. observe_empty( obs ). ENDIF.
    LOOP AT obs-elves INTO DATA(elf).
      READ TABLE tracks ASSIGNING FIELD-SYMBOL(<track>) WITH KEY idx = elf-idx.
      IF sy-subrc <> 0. APPEND VALUE #( idx = elf-idx last_score_tick = -100 ) TO tracks ASSIGNING <track>. ENDIF.
      IF elf-node <> -1 AND zcl_types=>last( <track>-nodes ) <> elf-node.
        APPEND elf-node TO <track>-nodes. IF lines( <track>-nodes ) > 10. DELETE <track>-nodes INDEX 1. ENDIF.
        READ TABLE <track>-visits ASSIGNING FIELD-SYMBOL(<visit>) WITH KEY node = elf-node.
        IF sy-subrc = 0. <visit>-count = <visit>-count + 1.
        ELSE. APPEND VALUE #( node = elf-node count = 1 ) TO <track>-visits. ENDIF.
      ENDIF.
      IF obs-score > last_score AND elf-node <> -1. <track>-last_score_tick = obs-tick. ENDIF.
    ENDLOOP.
    last_score = obs-score.
  ENDMETHOD.
  METHOD tasks.
    TYPES: BEGIN OF exit, edge TYPE zcl_types=>edge, preference TYPE f, END OF exit.
    LOOP AT obs-elves INTO DATA(elf).
      IF line_exists( empty[ table_line = elf-idx ] ). CONTINUE. ENDIF.
      READ TABLE tracks INTO DATA(track) WITH KEY idx = elf-idx. ASSERT sy-subrc = 0.
      DATA(node) = zcl_types=>endpoint( elf ). DATA(eta) = zcl_types=>remaining( elf ).
      DATA(previous_node) = COND i( WHEN elf-in_transit = abap_true THEN elf-frm ELSE zcl_types=>last( nodes = track-nodes offset = 2 fallback = node ) ).
      DATA(unique_nodes) = track-nodes. SORT unique_nodes BY table_line. DELETE ADJACENT DUPLICATES FROM unique_nodes COMPARING ALL FIELDS.
      DATA(repetitions) = lines( track-nodes ) - lines( unique_nodes ).
      DATA(shortcut) = evader->distance( u = previous_node v = node ) - graph->distance( u = previous_node v = node ).
      DATA(mode) = goblin_mode( remaining = t_max - obs-tick tick = obs-tick repetitions = repetitions commitment = eta shortcut = shortcut ).
      zcl_types=>set_mode( EXPORTING idx = elf-idx value = mode CHANGING modes = modes ).
      DATA(root) = VALUE task( elf = elf-idx node = node eta = eta probability = 1 mode = mode slot = 0 ).
      APPEND root TO result.
      DATA seen TYPE zcl_types=>ints. seen = VALUE #( ( node ) ).
      DATA frontier TYPE tt_states. frontier = VALUE #( ( task = root previous = previous_node ) ).
      DO CONV i( zcl_config=>g_movement_depth ) TIMES.
        DATA next_layer TYPE tt_states. CLEAR next_layer.
        LOOP AT frontier INTO DATA(state).
          DATA exits TYPE STANDARD TABLE OF exit WITH EMPTY KEY. CLEAR exits.
          LOOP AT evader->adj[ state-task-node + 1 ]-values INTO DATA(edge).
            DATA(forward) = evader->distance( u = previous_node v = edge-to ) - evader->distance( u = previous_node v = state-task-node ).
            DATA(preference) = CONV f( 1 ) + nmax( val1 = CONV f( -1 ) val2 = nmin( val1 = CONV f( 1 ) val2 = forward / edge-weight ) ) * CONV f( '0.3' ).
            IF edge-to = state-previous. preference = preference * COND f( WHEN mode = 'sweep' THEN CONV f( '0.8' ) ELSE CONV f( '0.18' ) ). ENDIF.
            preference = preference * ( CONV f( 1 ) + CONV f( '0.15' ) * evader->centrality[ edge-to + 1 ] ).
            IF mode <> 'sweep'.
              DATA(visits) = 0. READ TABLE track-visits INTO DATA(visit) WITH KEY node = edge-to. IF sy-subrc = 0. visits = visit-count. ENDIF.
              preference = preference / ( CONV f( 1 ) + CONV f( '0.12' ) * nmin( val1 = 4 val2 = visits ) ).
            ENDIF.
            IF obs-tick - track-last_score_tick < 5 AND edge-to = previous_node. preference = preference * CONV f( '0.7' ). ENDIF.
            APPEND VALUE #( edge = edge preference = preference ) TO exits.
          ENDLOOP.
          SORT exits STABLE BY preference DESCENDING edge-weight edge-to.
          IF lines( exits ) > zcl_config=>g_movement_exits. DELETE exits FROM CONV i( zcl_config=>g_movement_exits ) + 1. ENDIF.
          DATA(best) = CONV f( 1 ). IF exits IS NOT INITIAL. best = exits[ 1 ]-preference. ENDIF.
          LOOP AT exits INTO DATA(exit).
            IF line_exists( seen[ table_line = exit-edge-to ] ). CONTINUE. ENDIF.
            APPEND VALUE #( task = VALUE #( elf = elf-idx node = exit-edge-to eta = state-task-eta + exit-edge-weight
              probability = state-task-probability * ( exit-preference / best ) * CONV f( '0.8' ) mode = mode slot = 0 ) previous = state-task-node ) TO next_layer.
          ENDLOOP.
        ENDLOOP.
        SORT next_layer STABLE BY task-probability DESCENDING task-eta task-node.
        CLEAR frontier.
        LOOP AT next_layer INTO state.
          IF line_exists( seen[ table_line = state-task-node ] ). CONTINUE. ENDIF.
          APPEND state-task-node TO seen. APPEND state TO frontier. APPEND state-task TO result.
          IF lines( frontier ) >= zcl_config=>g_movement_exits * 2. EXIT. ENDIF.
        ENDLOOP.
      ENDDO.
    ENDLOOP.
  ENDMETHOD.
  METHOD assign_tasks.
    DATA active TYPE zcl_types=>positions.
    LOOP AT obs-goblins INTO DATA(g) WHERE destroy_timer = 0. APPEND g TO active. ENDLOOP. SORT active BY idx.
    IF active IS INITIAL OR tasks IS INITIAL. RETURN. ENDIF.
    DATA roots TYPE tt_tasks.
    LOOP AT tasks INTO DATA(task) WHERE probability = 1. APPEND task TO roots. ENDLOOP.
    DATA chase_rows TYPE tt_tasks. chase_rows = roots.
    IF lines( chase_rows ) > lines( active ). DELETE chase_rows FROM lines( active ) + 1. ENDIF.
    DATA costs TYPE zcl_types=>matrix.
    LOOP AT chase_rows INTO task.
      DATA(row) = VALUE zcl_types=>frow( ).
      LOOP AT active INTO g.
        DATA(inertia) = CONV f( 0 ).
        IF line_exists( previous_tasks[ idx = g-idx node = task-node ] ). inertia = zcl_config=>g_movement_inertia. ENDIF.
        APPEND zcl_types=>remaining( g ) + graph->distance( u = zcl_types=>endpoint( g ) v = task-node ) - inertia TO row-values.
      ENDLOOP.
      APPEND row TO costs.
    ENDLOOP.
    DATA(chasers) = zcl_assignment=>assign( costs ).
    LOOP AT chasers INTO DATA(chaser).
      DATA(i) = sy-tabix. APPEND VALUE #( idx = active[ chaser + 1 ]-idx task = chase_rows[ i ] ) TO result.
    ENDLOOP.
    DATA hunters TYPE zcl_types=>positions.
    LOOP AT active INTO g. IF NOT line_exists( result[ idx = g-idx ] ). APPEND g TO hunters. ENDIF. ENDLOOP.
    IF hunters IS INITIAL. RETURN. ENDIF.
    DATA slots TYPE tt_tasks.
    LOOP AT tasks INTO task WHERE probability < 1. APPEND task TO slots. ENDLOOP.
    IF slots IS INITIAL. LOOP AT roots INTO task. task-slot = 1. APPEND task TO slots. ENDLOOP. ENDIF.
    DATA(originals) = slots. DATA(duplicate) = 1.
    WHILE lines( slots ) < lines( hunters ).
      LOOP AT originals INTO task. task-slot = duplicate. APPEND task TO slots. ENDLOOP. duplicate = duplicate + 1.
    ENDWHILE.
    CLEAR costs.
    LOOP AT hunters INTO g.
      CLEAR row.
      LOOP AT slots INTO task.
        DATA(arrival) = zcl_types=>remaining( g ) + graph->distance( u = zcl_types=>endpoint( g ) v = task-node ).
        DATA(dwell) = COND f( WHEN zcl_types=>endpoint( g ) = task-node THEN max_dwell - g-dwell ELSE max_dwell ).
        DATA(late) = nmax( val1 = CONV f( 0 ) val2 = arrival - task-eta ). DATA(early) = nmax( val1 = CONV f( 0 ) val2 = task-eta - arrival - dwell ).
        DATA(p_late) = zcl_config=>g_contain_late. DATA(p_early) = zcl_config=>g_contain_early. DATA(p_crowd) = zcl_config=>g_contain_crowd.
        CASE task-mode.
          WHEN 'intercept'. p_late = zcl_config=>g_intercept_late. p_early = zcl_config=>g_intercept_early. p_crowd = zcl_config=>g_intercept_crowd.
          WHEN 'sweep'. p_late = zcl_config=>g_sweep_late. p_early = zcl_config=>g_sweep_early. p_crowd = zcl_config=>g_sweep_crowd.
          WHEN 'finish'. p_late = zcl_config=>g_finish_late. p_early = zcl_config=>g_finish_early. p_crowd = zcl_config=>g_finish_crowd.
        ENDCASE.
        inertia = 0. IF line_exists( previous_tasks[ idx = g-idx node = task-node ] ). inertia = zcl_config=>g_movement_inertia. ENDIF.
        APPEND arrival * COND f( WHEN task-mode = 'finish' OR task-mode = 'sweep' THEN CONV f( '0.65' ) ELSE CONV f( '0.35' ) )
          + p_late * late + p_early * early + ( CONV f( 1 ) - task-probability ) * 12 + task-slot * p_crowd - inertia TO row-values.
      ENDLOOP.
      APPEND row TO costs.
    ENDLOOP.
    DATA(allocation) = zcl_assignment=>assign( costs ).
    LOOP AT hunters INTO g. i = sy-tabix. APPEND VALUE #( idx = g-idx task = slots[ allocation[ i ] + 1 ] ) TO result. ENDLOOP.
  ENDMETHOD.
  METHOD territory_moves.
    TYPES: BEGIN OF ordered, g TYPE zcl_types=>position, index TYPE i, distance TYPE f, END OF ordered.
    DATA(n) = graph->n.
    DATA active_elves TYPE zcl_types=>positions.
    LOOP AT obs-elves INTO DATA(e). IF NOT line_exists( empty[ table_line = e-idx ] ). APPEND e TO active_elves. ENDIF. ENDLOOP.
    DATA(heading_bias) = heading_weight( lines( obs-elves ) ).
    DATA arrival_fields TYPE zcl_types=>matrix.
    LOOP AT obs-goblins INTO DATA(g).
      DATA(row) = VALUE zcl_types=>frow( ).
      DO n TIMES. APPEND zcl_timed=>eta( graph = graph goblin = g node = sy-index - 1 ) TO row-values. ENDDO. APPEND row TO arrival_fields.
    ENDLOOP.
    DATA(envelope) = NEW zcl_envelope( rows = arrival_fields size = n ).
    DATA elf_fields TYPE tt_fields.
    LOOP AT active_elves INTO e.
      DATA(to) = zcl_types=>endpoint( e ). DATA(from) = to.
      IF e-in_transit = abap_true. from = e-frm.
      ELSE. READ TABLE tracks INTO DATA(track) WITH KEY idx = e-idx. IF sy-subrc = 0. from = zcl_types=>last( nodes = track-nodes offset = 2 fallback = to ). ENDIF. ENDIF.
      DATA(heading_distance) = evader->distance( u = from v = to ).
      DATA(field) = VALUE field( elf = e ).
      DO n TIMES. APPEND zcl_types=>remaining( e ) + evader->distance( u = to v = sy-index - 1 ) TO field-times. ENDDO.
      DO n TIMES.
        DATA(node) = sy-index - 1.
        DATA(ahead) = xsdbool( from <> to AND evader->distance( u = from v = node ) >= heading_distance + evader->distance( u = to v = node ) ).
        APPEND COND f( WHEN ahead = abap_true THEN heading_bias ELSE 1 ) * zcl_config=>g_territory_proximity
          / ( zcl_config=>g_territory_proximity + field-times[ node + 1 ] ) TO field-weights.
      ENDDO.
      APPEND field TO elf_fields.
    ENDLOOP.
    DATA order TYPE STANDARD TABLE OF ordered WITH EMPTY KEY.
    LOOP AT obs-goblins INTO g.
      DATA(index) = sy-tabix - 1. IF g-node = -1 OR g-destroy_timer <> 0. CONTINUE. ENDIF.
      DATA(nearest) = zcl_types=>inf.
      LOOP AT active_elves INTO e. nearest = nmin( val1 = nearest val2 = graph->distance( u = g-node v = zcl_types=>endpoint( e ) ) ). ENDLOOP.
      APPEND VALUE #( g = g index = index distance = nearest ) TO order.
    ENDLOOP.
    SORT order STABLE BY distance g-idx.
    WHILE lines( territory_nodes ) < lines( active_elves ). APPEND VALUE #( values = zcl_types=>is( n ) ) TO territory_nodes. ENDWHILE.
    DATA(lengths) = zcl_types=>is( lines( active_elves ) ). DATA choices TYPE zcl_types=>mappings.
    DO CONV i( zcl_config=>g_territory_passes ) TIMES.
      LOOP AT order INTO DATA(ordered).
        g = ordered-g. index = ordered-index.
        READ TABLE obs-my INTO DATA(unit) WITH KEY idx = g-idx. ASSERT sy-subrc = 0.
        from = unit-node. DATA(legal) = unit-legal_targets.
        IF g-dwell < max_dwell. INSERT -1 INTO legal INDEX 1. ENDIF.
        IF legal IS INITIAL. CONTINUE. ENDIF.
        territory_other = envelope->excluding( index = index size = n ).
        LOOP AT elf_fields INTO field.
          DATA(j) = sy-tabix. DATA(length) = 0.
          DO n TIMES.
            node = sy-index - 1.
            IF field-times[ node + 1 ] < territory_other[ node + 1 ]. length = length + 1. territory_nodes[ j ]-values[ length ] = node. ENDIF.
          ENDDO.
          lengths[ j ] = length.
        ENDLOOP.
        DATA(best) = zcl_types=>inf. DATA(choice) = legal[ 1 ].
        LOOP AT legal INTO DATA(next).
          to = COND i( WHEN next = -1 THEN from ELSE next ).
          DATA(delay) = COND f( WHEN next = -1 THEN 0 ELSE graph->weight( u = from v = next ) - 1 ). DATA(cost) = CONV f( 0 ).
          LOOP AT elf_fields INTO field.
            j = sy-tabix.
            DO lengths[ j ] TIMES.
              node = territory_nodes[ j ]-values[ sy-index ].
              IF field-times[ node + 1 ] < delay + graph->distance( u = to v = node ). cost = cost + field-weights[ node + 1 ]. ENDIF.
            ENDDO.
            e = field-elf.
            IF next <> -1 AND ( ( delay = 0 AND zcl_types=>endpoint( e ) = next AND ( e-node <> -1 OR zcl_types=>remaining( e ) <= 1 ) )
              OR ( e-in_transit = abap_true AND e-to = from AND e-frm = next ) ). cost = cost - zcl_config=>g_territory_catch. ENDIF.
          ENDLOOP.
          READ TABLE assigned INTO DATA(task) WITH KEY idx = g-idx.
          IF sy-subrc = 0. cost = cost + zcl_config=>g_territory_approach * ( delay + graph->distance( u = to v = task-task-node ) ). ENDIF.
          IF cost < best. best = cost. choice = next. ENDIF.
        ENDLOOP.
        READ TABLE choices ASSIGNING FIELD-SYMBOL(<choice>) WITH KEY idx = g-idx.
        IF sy-subrc = 0. <choice>-node = choice. ELSE. APPEND VALUE #( idx = g-idx node = choice ) TO choices. ENDIF.
        to = COND i( WHEN choice = -1 THEN from ELSE choice ). delay = COND f( WHEN choice = -1 THEN 0 ELSE graph->weight( u = from v = choice ) - 1 ).
        envelope->update( index = index distance = graph->distances[ to + 1 ]-values delay = delay ).
      ENDLOOP.
    ENDDO.
    LOOP AT obs-my INTO unit.
      READ TABLE choices INTO DATA(selected) WITH KEY idx = unit-idx.
      IF sy-subrc = 0 AND selected-node <> -1. APPEND selected-node TO result. CONTINUE. ENDIF.
      READ TABLE obs-goblins INTO g WITH KEY idx = unit-idx. ASSERT sy-subrc = 0.
      choice = -1.
      IF unit-node <> -1 AND g-destroy_timer = 0 AND g-dwell >= max_dwell AND unit-legal_targets IS NOT INITIAL. choice = unit-legal_targets[ 1 ]. ENDIF.
      APPEND choice TO result.
    ENDLOOP.
  ENDMETHOD.
  METHOD moves.
    observe( obs ). DATA(tasks) = tasks( obs ). DATA(assigned) = assign_tasks( obs = obs tasks = tasks ).
    " The frozen production policy is territory-assignment. previousTasks is not updated on this branch in v6.
    result = territory_moves( obs = obs assigned = assigned ).
  ENDMETHOD.
ENDCLASS.
