CLASS zcl_draft DEFINITION PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS gift_distance IMPORTING graph TYPE REF TO zcl_graph dests TYPE zcl_types=>destinations
      a TYPE i b TYPE i RETURNING VALUE(result) TYPE f.
    CLASS-METHODS insertion_routes IMPORTING graph TYPE REF TO zcl_graph gifts TYPE zcl_types=>ints
      dests TYPE zcl_types=>destinations count TYPE i balance TYPE f RETURNING VALUE(result) TYPE zcl_types=>carrying.
    CLASS-METHODS detour_blocks IMPORTING graph TYPE REF TO zcl_graph count TYPE i shortlist TYPE i RETURNING VALUE(result) TYPE zcl_types=>roads.
    CLASS-METHODS coverage IMPORTING graph TYPE REF TO zcl_graph count TYPE i RETURNING VALUE(result) TYPE zcl_types=>ints.
ENDCLASS.
CLASS zcl_draft IMPLEMENTATION.
  METHOD gift_distance.
    result = graph->distance( u = zcl_types=>destination( dests = dests gift = a ) v = zcl_types=>destination( dests = dests gift = b ) ).
  ENDMETHOD.
  METHOD insertion_routes.
    TYPES: BEGIN OF ranked, gift TYPE i, value TYPE f, END OF ranked.
    DATA remaining TYPE zcl_types=>ints. remaining = gifts. SORT remaining BY table_line.
    DATA(lengths) = zcl_types=>fs( count ). DATA seeds TYPE zcl_types=>ints.
    DO count TIMES. APPEND VALUE #( idx = sy-index - 1 ) TO result. ENDDO.
    DO count TIMES.
      DATA(owner_index) = sy-index.
      IF remaining IS INITIAL. EXIT. ENDIF.
      DATA(idx) = 1. DATA(farthest) = CONV f( -1 ).
      LOOP AT remaining INTO DATA(gift).
        DATA(j) = sy-tabix. DATA(separation) = CONV f( 0 ).
        IF seeds IS NOT INITIAL.
          separation = zcl_types=>inf.
          LOOP AT seeds INTO DATA(seed). separation = nmin( val1 = separation val2 = gift_distance( graph = graph dests = dests a = seed b = gift ) ). ENDLOOP.
        ELSE.
          LOOP AT remaining INTO DATA(other). separation = separation + gift_distance( graph = graph dests = dests a = other b = gift ). ENDLOOP.
        ENDIF.
        IF separation > farthest. farthest = separation. idx = j. ENDIF.
      ENDLOOP.
      gift = remaining[ idx ]. DELETE remaining INDEX idx. APPEND gift TO seeds.
      ASSIGN result[ owner_index ] TO FIELD-SYMBOL(<owner>). APPEND gift TO <owner>-gifts.
    ENDDO.
    DATA ranked_gifts TYPE STANDARD TABLE OF ranked WITH EMPTY KEY.
    LOOP AT remaining INTO gift.
      DATA(nearest) = zcl_types=>inf.
      LOOP AT seeds INTO seed. nearest = nmin( val1 = nearest val2 = gift_distance( graph = graph dests = dests a = gift b = seed ) ). ENDLOOP.
      APPEND VALUE #( gift = gift value = nearest ) TO ranked_gifts.
    ENDLOOP.
    SORT ranked_gifts STABLE BY value gift.
    DATA(average) = CONV f( lines( gifts ) ) / count.
    LOOP AT ranked_gifts INTO DATA(ranked_gift).
      gift = ranked_gift-gift.
      DATA(owner) = 1. DATA(slot) = 1. DATA(increment) = CONV f( 0 ). DATA(best) = zcl_types=>inf.
      LOOP AT result INTO DATA(route).
        DATA(i) = sy-tabix. DATA(k) = 1.
        WHILE k <= lines( route-gifts ) + 1.
          DATA(extra) = CONV f( 0 ).
          IF k > 1. extra = gift_distance( graph = graph dests = dests a = route-gifts[ k - 1 ] b = gift ). ENDIF.
          IF k <= lines( route-gifts ). extra = extra + gift_distance( graph = graph dests = dests a = gift b = route-gifts[ k ] ). ENDIF.
          IF k > 1 AND k <= lines( route-gifts ). extra = extra - gift_distance( graph = graph dests = dests a = route-gifts[ k - 1 ] b = route-gifts[ k ] ). ENDIF.
          DATA(cost) = extra + balance * lengths[ i ] / nmax( val1 = CONV f( 1 ) val2 = average )
            + balance * nmax( val1 = CONV f( 0 ) val2 = lines( route-gifts ) - average ) * 2.
          IF cost < best. best = cost. owner = i. slot = k. increment = extra. ENDIF.
          k = k + 1.
        ENDWHILE.
      ENDLOOP.
      ASSIGN result[ owner ] TO <owner>. INSERT gift INTO <owner>-gifts INDEX slot.
      lengths[ owner ] = lengths[ owner ] + increment.
    ENDLOOP.
    LOOP AT result ASSIGNING <owner>.
      DO 3 TIMES.
        DATA(a) = 1.
        WHILE a < lines( <owner>-gifts ).
          DATA(b) = a + 1.
          WHILE b <= lines( <owner>-gifts ).
            DATA(old) = CONV f( 0 ). DATA(fresh) = CONV f( 0 ).
            IF a > 1.
              old = gift_distance( graph = graph dests = dests a = <owner>-gifts[ a - 1 ] b = <owner>-gifts[ a ] ).
              fresh = gift_distance( graph = graph dests = dests a = <owner>-gifts[ a - 1 ] b = <owner>-gifts[ b ] ).
            ENDIF.
            IF b < lines( <owner>-gifts ).
              old = old + gift_distance( graph = graph dests = dests a = <owner>-gifts[ b ] b = <owner>-gifts[ b + 1 ] ).
              fresh = fresh + gift_distance( graph = graph dests = dests a = <owner>-gifts[ a ] b = <owner>-gifts[ b + 1 ] ).
            ENDIF.
            IF fresh < old.
              DATA(left) = a. DATA(right) = b.
              WHILE left < right.
                DATA(tmp) = <owner>-gifts[ left ]. <owner>-gifts[ left ] = <owner>-gifts[ right ]. <owner>-gifts[ right ] = tmp.
                left = left + 1. right = right - 1.
              ENDWHILE.
            ENDIF.
            b = b + 1.
          ENDWHILE.
          a = a + 1.
        ENDWHILE.
      ENDDO.
    ENDLOOP.
  ENDMETHOD.
  METHOD detour_blocks.
    TYPES: BEGIN OF candidate, u TYPE i, v TYPE i, id TYPE i, value TYPE f, END OF candidate.
    DATA pool TYPE STANDARD TABLE OF candidate WITH EMPTY KEY.
    LOOP AT graph->roads INTO DATA(road).
      DATA(id) = sy-tabix - 1.
      APPEND VALUE #( u = road-u v = road-v id = id value = ( CONV f( '0.15' ) + graph->traffic[ id + 1 ] ) / graph->weight( u = road-u v = road-v ) ) TO pool.
    ENDLOOP.
    SORT pool BY value DESCENDING id.
    IF lines( pool ) > shortlist. DELETE pool FROM shortlist + 1. ENDIF.
    DATA blocked TYPE zcl_types=>ints.
    WHILE lines( result ) < count AND pool IS NOT INITIAL.
      DATA(selected) = -1. DATA(best) = CONV f( 0 ).
      LOOP AT pool INTO DATA(edge).
        DATA(idx) = sy-tabix. APPEND edge-id TO blocked.
        DATA(tree) = graph->dijkstra( source = edge-u blocked = blocked goal = edge-v ).
        DATA(alternate) = tree-distance[ edge-v + 1 ]. DELETE blocked INDEX lines( blocked ).
        DATA(score) = CONV f( -1 ).
        IF alternate <> zcl_types=>inf.
          score = nmin( val1 = CONV f( 60 ) val2 = alternate - graph->weight( u = edge-u v = edge-v ) ) * ( CONV f( '0.25' ) + graph->traffic[ edge-id + 1 ] ).
        ENDIF.
        IF score > best. best = score. selected = idx. ENDIF.
      ENDLOOP.
      IF selected < 0. EXIT. ENDIF.
      edge = pool[ selected ]. DELETE pool INDEX selected. APPEND edge-id TO blocked.
      APPEND VALUE #( u = edge-u v = edge-v ) TO result.
    ENDWHILE.
  ENDMETHOD.
  METHOD coverage.
    DATA(nearest) = zcl_types=>fs( count = graph->n value = zcl_types=>inf ).
    DO count TIMES.
      DATA(i) = sy-index - 1. DATA(choice) = 0. DATA(best) = - zcl_types=>inf.
      DO graph->n TIMES.
        DATA(node) = sy-index - 1. DATA(value) = CONV f( 0 ).
        IF i = 0.
          LOOP AT graph->distances[ node + 1 ]-values INTO DATA(d). value = value + d. ENDLOOP.
          value = - value.
        ELSE. value = nearest[ node + 1 ] * ( CONV f( '0.8' ) + CONV f( '0.2' ) * graph->centrality[ node + 1 ] ). ENDIF.
        IF value > best. choice = node. best = value. ENDIF.
      ENDDO.
      APPEND choice TO result.
      DO graph->n TIMES. node = sy-index - 1. nearest[ node + 1 ] = nmin( val1 = nearest[ node + 1 ] val2 = graph->distance( u = node v = choice ) ). ENDDO.
    ENDDO.
    DO 2 TIMES.
      DATA cells TYPE zcl_types=>imatrix. CLEAR cells.
      DO lines( result ) TIMES. APPEND INITIAL LINE TO cells. ENDDO.
      DO graph->n TIMES.
        node = sy-index - 1. DATA(owner) = 1. DATA(idx) = 2.
        WHILE idx <= lines( result ).
          IF graph->distance( u = node v = result[ idx ] ) < graph->distance( u = node v = result[ owner ] ). owner = idx. ENDIF.
          idx = idx + 1.
        ENDWHILE.
        ASSIGN cells[ owner ] TO FIELD-SYMBOL(<cell>). APPEND node TO <cell>-values.
      ENDDO.
      LOOP AT cells INTO DATA(cell).
        idx = sy-tabix. best = zcl_types=>inf.
        LOOP AT cell-values INTO DATA(candidate).
          DATA(cost) = CONV f( 0 ).
          LOOP AT cell-values INTO node. cost = cost + graph->distance( u = candidate v = node ) ** 2. ENDLOOP.
          IF cost < best. best = cost. result[ idx ] = candidate. ENDIF.
        ENDLOOP.
      ENDLOOP.
    ENDDO.
  ENDMETHOD.
ENDCLASS.
