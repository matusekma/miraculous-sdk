CLASS zcl_strategy DEFINITION PUBLIC.
  PUBLIC SECTION.
    DATA stat TYPE zcl_types=>stat.
    DATA base TYPE REF TO zcl_graph.
    DATA hunter TYPE REF TO zcl_graph.
    DATA evader TYPE REF TO zcl_graph.
    DATA destinations TYPE zcl_types=>destinations.
    DATA elf TYPE REF TO zcl_elf.
    DATA goblin TYPE REF TO zcl_goblin.
    METHODS constructor IMPORTING stat TYPE zcl_types=>stat.
    METHODS loadout IMPORTING view TYPE zcl_types=>draft_view RETURNING VALUE(result) TYPE zcl_types=>carrying.
    METHODS slow_tiles RETURNING VALUE(result) TYPE zcl_types=>ints.
    METHODS apply_tiles IMPORTING tiles TYPE zcl_types=>ints.
    METHODS goblin_setup IMPORTING view TYPE zcl_types=>draft_view RETURNING VALUE(result) TYPE zcl_types=>setup.
    METHODS elf_starts IMPORTING view TYPE zcl_types=>draft_view RETURNING VALUE(result) TYPE zcl_types=>ints.
    METHODS moves IMPORTING obs TYPE zcl_types=>observation RETURNING VALUE(result) TYPE zcl_types=>ints.
    CLASS-METHODS fallback IMPORTING obs TYPE zcl_types=>observation RETURNING VALUE(result) TYPE zcl_types=>ints.
ENDCLASS.
CLASS zcl_strategy IMPLEMENTATION.
  METHOD constructor.
    me->stat = stat. IF stat-side = 'elf'. destinations = stat-destinations. ENDIF.
    base = NEW zcl_graph( size = stat-n_nodes raw = stat-raw ). base->prepare( ). hunter = base. evader = base.
  ENDMETHOD.
  METHOD loadout.
    TYPES: BEGIN OF ranked, gift TYPE i, value TYPE f, END OF ranked.
    result = zcl_draft=>insertion_routes( graph = base gifts = view-gift_ids dests = destinations count = view-n_elves balance = zcl_config=>e_loadout_balance ).
    LOOP AT result ASSIGNING FIELD-SYMBOL(<route>).
      DATA values TYPE STANDARD TABLE OF ranked WITH EMPTY KEY. CLEAR values.
      LOOP AT <route>-gifts INTO DATA(gift).
        DATA(nearest) = zcl_types=>inf. DATA(sum) = CONV f( 0 ). DATA(count) = 0.
        LOOP AT <route>-gifts INTO DATA(other) WHERE table_line <> gift.
          DATA(distance) = zcl_draft=>gift_distance( graph = base dests = destinations a = other b = gift ).
          nearest = nmin( val1 = nearest val2 = distance ). sum = sum + distance. count = count + 1.
        ENDLOOP.
        DATA(value) = CONV f( 0 ). IF count <> 0. value = nearest + zcl_config=>e_loadout_sacrifice * sum / count. ENDIF.
        APPEND VALUE #( gift = gift value = value ) TO values.
      ENDLOOP.
      SORT values STABLE BY value DESCENDING gift. CLEAR <route>-gifts.
      LOOP AT values INTO DATA(ranked). APPEND ranked-gift TO <route>-gifts. ENDLOOP.
    ENDLOOP.
  ENDMETHOD.
  METHOD slow_tiles.
    CLEAR result.
  ENDMETHOD.
  METHOD apply_tiles.
    hunter = base.
    IF tiles IS NOT INITIAL. hunter = NEW zcl_graph( size = stat-n_nodes raw = stat-raw tiles = tiles slow = stat-slow_ticks ). hunter->prepare( ). ENDIF.
  ENDMETHOD.
  METHOD goblin_setup.
    apply_tiles( view-slow_tiles ).
    result-roadblocks = zcl_draft=>detour_blocks( graph = hunter count = view-n_roadblocks shortlist = CONV i( zcl_config=>g_goblin_setup_shortlist ) ).
    evader = hunter.
    IF result-roadblocks IS NOT INITIAL.
      evader = NEW zcl_graph( size = stat-n_nodes raw = stat-raw tiles = view-slow_tiles slow = stat-slow_ticks blocks = result-roadblocks ). evader->prepare( ).
    ENDIF.
    goblin = NEW zcl_goblin( graph = hunter evader = evader t_max = stat-t_max max_dwell = stat-goblin_max_dwell ).
    result-starts = zcl_draft=>coverage( graph = hunter count = view-n_goblins ).
  ENDMETHOD.
  METHOD elf_starts.
    apply_tiles( view-slow_tiles ). evader = hunter.
    IF view-roadblocks IS NOT INITIAL.
      evader = NEW zcl_graph( size = stat-n_nodes raw = stat-raw tiles = view-slow_tiles slow = stat-slow_ticks blocks = view-roadblocks ). evader->prepare( ).
    ENDIF.
    DATA banned TYPE zcl_types=>ints. LOOP AT destinations INTO DATA(dest). APPEND dest-node TO banned. ENDLOOP.
    DATA(safety) = zcl_types=>fs( count = base->n value = zcl_types=>inf ).
    LOOP AT view-goblin_starts INTO DATA(g).
      DO base->n TIMES. DATA(node) = sy-index - 1. safety[ node + 1 ] = nmin( val1 = safety[ node + 1 ] val2 = hunter->distance( u = g v = node ) ). ENDDO.
    ENDLOOP.
    DATA(select_territory) = xsdbool( view-n_elves >= zcl_config=>e_elf_starts_team_min AND view-n_elves <= zcl_config=>e_elf_starts_team_max ).
    DO view-n_elves TIMES.
      DATA(idx) = sy-index - 1. DATA(gifts) = zcl_types=>gifts( cargo = view-carrying idx = idx ).
      DATA goals TYPE zcl_types=>ints. CLEAR goals.
      LOOP AT gifts INTO DATA(gift). APPEND zcl_types=>destination( dests = destinations gift = gift ) TO goals. ENDLOOP.
      DATA(burst_cost) = zcl_types=>inf. DATA(burst_node) = view-default_starts[ idx + 1 ]. DATA(burst_region) = CONV f( 0 ).
      DATA(territory_region) = - zcl_types=>inf. DATA(territory_cost) = zcl_types=>inf. DATA(territory_node) = burst_node.
      DO base->n TIMES.
        node = sy-index - 1.
        IF line_exists( banned[ table_line = node ] ) OR line_exists( view-goblin_starts[ table_line = node ] ). CONTINUE. ENDIF.
        DATA(cursor) = node. DATA(elapsed) = CONV f( 0 ). DATA(benefit) = CONV f( 0 ).
        DATA used TYPE zcl_types=>ints. CLEAR used.
        DO nmin( val1 = 3 val2 = lines( gifts ) ) TIMES.
          DATA(step) = sy-index - 1. DATA(selected) = -1. DATA(distance) = zcl_types=>inf.
          LOOP AT gifts INTO gift.
            IF line_exists( used[ table_line = gift ] ). CONTINUE. ENDIF.
            DATA(travel) = evader->distance( u = cursor v = zcl_types=>destination( dests = destinations gift = gift ) ).
            IF travel < distance. selected = gift. distance = travel. ENDIF.
          ENDLOOP.
          IF selected < 0. EXIT. ENDIF.
          APPEND selected TO used. cursor = zcl_types=>destination( dests = destinations gift = selected ). elapsed = elapsed + distance.
          benefit = benefit + nmin( val1 = CONV f( 9 ) val2 = nmax( val1 = CONV f( -9 ) val2 = safety[ cursor + 1 ] - elapsed ) ) / ( CONV f( 1 ) + step * CONV f( '0.4' ) ).
        ENDDO.
        DATA(first) = CONV f( 0 ).
        IF gifts IS NOT INITIAL.
          first = zcl_types=>inf. LOOP AT gifts INTO gift. first = nmin( val1 = first val2 = evader->distance( u = node v = zcl_types=>destination( dests = destinations gift = gift ) ) ). ENDLOOP.
        ENDIF.
        DATA(crowd) = CONV f( 0 ).
        LOOP AT result INTO DATA(other). crowd = crowd + nmax( val1 = CONV f( 0 ) val2 = CONV f( 10 ) - evader->distance( u = node v = other ) ). ENDLOOP.
        DATA(cost) = first + elapsed * CONV f( '0.14' ) - benefit * CONV f( '0.65' ) - nmin( val1 = CONV f( 40 ) val2 = safety[ node + 1 ] ) * zcl_config=>e_elf_starts_safety
          + crowd + COND f( WHEN safety[ node + 1 ] < 4 THEN 60 ELSE 0 ) + COND f( WHEN lines( evader->adj[ node + 1 ]-values ) < 2 THEN 10 ELSE 0 ).
        DATA(region) = CONV f( 0 ).
        DO base->n TIMES.
          DATA(goal) = sy-index - 1.
          IF evader->distance( u = node v = goal ) < safety[ goal + 1 ] - 1.
            region = region + 1 + COND f( WHEN line_exists( goals[ table_line = goal ] ) THEN zcl_config=>e_elf_starts_territory ELSE 0 ).
          ENDIF.
        ENDDO.
        IF cost < burst_cost. burst_cost = cost. burst_node = node. burst_region = region. ENDIF.
        IF region > territory_region OR ( region = territory_region AND cost < territory_cost ). territory_region = region. territory_cost = cost. territory_node = node. ENDIF.
      ENDDO.
      DATA(territory_gain) = territory_region - burst_region.
      DATA(team_territory) = xsdbool( select_territory = abap_true AND territory_cost - burst_cost <= zcl_config=>e_elf_starts_territory_cost ).
      DATA(gain_territory) = xsdbool( select_territory = abap_false AND territory_gain >= zcl_config=>e_elf_starts_territory_gain ).
      APPEND COND i( WHEN team_territory = abap_true OR gain_territory = abap_true THEN territory_node ELSE burst_node ) TO result.
    ENDDO.
    elf = NEW zcl_elf( graph = evader hunter = hunter dests = destinations t_max = stat-t_max ).
  ENDMETHOD.
  METHOD moves.
    IF stat-side = 'elf'. result = elf->moves( obs ). ELSE. result = goblin->moves( obs ). ENDIF.
    LOOP AT obs-my INTO DATA(unit).
      DATA(idx) = sy-tabix.
      IF unit-node = -1 OR NOT line_exists( unit-legal_targets[ table_line = result[ idx ] ] ). result[ idx ] = -1. ENDIF.
    ENDLOOP.
  ENDMETHOD.
  METHOD fallback.
    LOOP AT obs-my INTO DATA(unit).
      APPEND COND i( WHEN unit-node = -1 OR unit-legal_targets IS INITIAL THEN -1 ELSE unit-legal_targets[ 1 ] ) TO result.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.
