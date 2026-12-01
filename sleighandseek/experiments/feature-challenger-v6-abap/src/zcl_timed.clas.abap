CLASS zcl_timed DEFINITION PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS count_bits IMPORTING mask TYPE i RETURNING VALUE(result) TYPE i.
    CLASS-METHODS add_bit IMPORTING mask TYPE i index TYPE i RETURNING VALUE(result) TYPE i.
    CLASS-METHODS union IMPORTING a TYPE i b TYPE i RETURNING VALUE(result) TYPE i.
    CLASS-METHODS eta IMPORTING graph TYPE REF TO zcl_graph goblin TYPE zcl_types=>position node TYPE i RETURNING VALUE(result) TYPE f.
    CLASS-METHODS first_catches IMPORTING source TYPE i next TYPE i goblins TYPE zcl_types=>positions weight TYPE f RETURNING VALUE(result) TYPE i.
    CLASS-METHODS threat IMPORTING fields TYPE zcl_types=>matrix node TYPE i elapsed TYPE f immediate TYPE abap_bool RETURNING VALUE(result) TYPE i.
    CLASS-METHODS routes IMPORTING graph TYPE REF TO zcl_graph hunter TYPE REF TO zcl_graph goblins TYPE zcl_types=>positions
      source TYPE i legal TYPE zcl_types=>ints back TYPE i reversal TYPE f limit TYPE i RETURNING VALUE(result) TYPE zcl_types=>timed.
ENDCLASS.
CLASS zcl_timed IMPLEMENTATION.
  METHOD count_bits.
    DATA bits TYPE x LENGTH 4. bits = mask.
    DATA flag TYPE c LENGTH 1.
    DO 32 TIMES. GET BIT sy-index OF bits INTO flag. IF flag = '1'. result = result + 1. ENDIF. ENDDO.
  ENDMETHOD.
  METHOD add_bit.
    DATA bits TYPE x LENGTH 4. bits = mask.
    DATA(pos) = 32 - index MOD 32. SET BIT pos OF bits TO 1. result = bits.
  ENDMETHOD.
  METHOD union.
    DATA aa TYPE x LENGTH 4. DATA bb TYPE x LENGTH 4. aa = a. bb = b. aa = aa BIT-OR bb. result = aa.
  ENDMETHOD.
  METHOD eta.
    DATA(source) = zcl_types=>endpoint( goblin ).
    result = zcl_types=>remaining( goblin ) + goblin-destroy_timer + graph->distance( u = source v = node ) - COND i( WHEN node = source THEN 0 ELSE 1 ).
  ENDMETHOD.
  METHOD first_catches.
    LOOP AT goblins INTO DATA(g).
      IF g-destroy_timer <> 0. CONTINUE. ENDIF.
      DATA(remaining) = zcl_types=>remaining( g ).
      IF g-node = source OR ( g-in_transit = abap_true AND
        ( ( g-to = source AND remaining = 1 ) OR ( g-frm = next AND g-to = source ) OR ( g-to = next AND remaining = weight ) ) ).
        result = result + 1.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.
  METHOD threat.
    DATA(horizon) = elapsed.
    IF immediate = abap_false.
      horizon = elapsed - nmax( val1 = CONV f( 0 ) val2 = elapsed - zcl_config=>e_routing_horizon ) * zcl_config=>e_routing_slack.
    ENDIF.
    LOOP AT fields INTO DATA(field).
      DATA(idx) = sy-tabix - 1.
      IF field-values[ node + 1 ] <= horizon. result = add_bit( mask = result index = idx ). ENDIF.
    ENDLOOP.
  ENDMETHOD.
  METHOD routes.
    result-cost = zcl_types=>fs( count = graph->n value = zcl_types=>inf ). result-time = zcl_types=>fs( graph->n ).
    result-mask = zcl_types=>is( graph->n ). result-first = zcl_types=>is( count = graph->n value = -1 ).
    DATA fields TYPE zcl_types=>matrix.
    LOOP AT goblins INTO DATA(g).
      DATA(row) = VALUE zcl_types=>frow( ).
      DO graph->n TIMES. APPEND eta( graph = hunter goblin = g node = sy-index - 1 ) TO row-values. ENDDO.
      APPEND row TO fields.
    ENDLOOP.
    result-mask[ source + 1 ] = threat( fields = fields node = source elapsed = 0 immediate = abap_true ).
    result-cost[ source + 1 ] = count_bits( result-mask[ source + 1 ] ) * zcl_config=>e_routing_catch.
    DATA(heap) = NEW zcl_heap( ). heap->push( node = source priority = result-cost[ source + 1 ] ).
    DATA(settled) = zcl_types=>is( graph->n ).
    WHILE heap->items IS NOT INITIAL AND result-expansions < limit.
      DATA(item) = heap->pop( ). DATA(u) = item-node.
      IF item-cost <> result-cost[ u + 1 ] OR settled[ u + 1 ] <> 0. CONTINUE. ENDIF.
      settled[ u + 1 ] = 1. result-expansions = result-expansions + 1.
      LOOP AT graph->adj[ u + 1 ]-values INTO DATA(edge).
        IF settled[ edge-to + 1 ] <> 0 OR ( u = source AND NOT line_exists( legal[ table_line = edge-to ] ) ). CONTINUE. ENDIF.
        DATA(elapsed) = result-time[ u + 1 ] + edge-weight.
        DATA(next_mask) = union( a = result-mask[ u + 1 ] b = threat( fields = fields node = edge-to elapsed = elapsed immediate = xsdbool( u = source ) ) ).
        IF u = source.
          LOOP AT goblins INTO g.
            DATA(idx) = sy-tabix - 1.
            IF g-destroy_timer <> 0. CONTINUE. ENDIF.
            IF ( g-in_transit = abap_true AND g-frm = edge-to AND g-to = source ) OR fields[ idx + 1 ]-values[ source + 1 ] <= 0.
              next_mask = add_bit( mask = next_mask index = idx ).
            ENDIF.
          ENDLOOP.
        ENDIF.
        DATA(penalty) = item-cost - result-time[ u + 1 ] - count_bits( result-mask[ u + 1 ] ) * zcl_config=>e_routing_catch
          + COND f( WHEN u = source AND edge-to = back THEN reversal ELSE 0 ).
        DATA(value) = elapsed + count_bits( next_mask ) * zcl_config=>e_routing_catch + penalty.
        IF value >= result-cost[ edge-to + 1 ]. CONTINUE. ENDIF.
        result-cost[ edge-to + 1 ] = value. result-time[ edge-to + 1 ] = elapsed. result-mask[ edge-to + 1 ] = next_mask.
        result-first[ edge-to + 1 ] = COND #( WHEN u = source THEN edge-to ELSE result-first[ u + 1 ] ). heap->push( node = edge-to priority = value ).
      ENDLOOP.
    ENDWHILE.
    DO graph->n TIMES. IF settled[ sy-index ] = 0. result-cost[ sy-index ] = zcl_types=>inf. ENDIF. ENDDO.
  ENDMETHOD.
ENDCLASS.
