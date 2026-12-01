CLASS zcl_graph DEFINITION PUBLIC.
  PUBLIC SECTION.
    DATA n TYPE i.
    DATA adj TYPE zcl_types=>adjacency.
    DATA roads TYPE zcl_types=>roads.
    DATA distances TYPE zcl_types=>matrix.
    DATA landmarks TYPE zcl_types=>ints.
    DATA centrality TYPE zcl_types=>floats.
    DATA traffic TYPE zcl_types=>floats.
    METHODS constructor IMPORTING size TYPE i raw TYPE zcl_types=>raw_graph
      tiles TYPE zcl_types=>ints OPTIONAL slow TYPE f DEFAULT 1 blocks TYPE zcl_types=>roads OPTIONAL.
    METHODS weight IMPORTING u TYPE i v TYPE i RETURNING VALUE(result) TYPE f.
    METHODS distance IMPORTING u TYPE i v TYPE i RETURNING VALUE(result) TYPE f.
    METHODS dijkstra IMPORTING source TYPE i blocked TYPE zcl_types=>ints OPTIONAL goal TYPE i DEFAULT -1
      RETURNING VALUE(result) TYPE zcl_types=>search.
    METHODS prepare.
    METHODS lower_bound IMPORTING u TYPE i goal TYPE i RETURNING VALUE(result) TYPE f.
    " Penalty matrix is structural input, not an executable JS callback.
    METHODS astar IMPORTING source TYPE i goal TYPE i limit TYPE i DEFAULT -1
      legal TYPE zcl_types=>ints OPTIONAL penalty TYPE zcl_types=>matrix OPTIONAL
      RETURNING VALUE(result) TYPE zcl_types=>route.
ENDCLASS.
CLASS zcl_graph IMPLEMENTATION.
  METHOD constructor.
    n = size.
    DO n TIMES. APPEND INITIAL LINE TO adj. ENDDO.
    LOOP AT raw INTO DATA(e).
      IF e-v <= e-u. CONTINUE. ENDIF.
      DATA(closed) = abap_false.
      LOOP AT blocks INTO DATA(b).
        IF ( b-u = e-u AND b-v = e-v ) OR ( b-u = e-v AND b-v = e-u ). closed = abap_true. EXIT. ENDIF.
      ENDLOOP.
      IF closed = abap_true. CONTINUE. ENDIF.
      DATA(w) = e-weight.
      IF line_exists( tiles[ table_line = e-u ] ) OR line_exists( tiles[ table_line = e-v ] ). w = nmax( val1 = w val2 = slow ). ENDIF.
      DATA(id) = lines( roads ).
      APPEND VALUE #( u = e-u v = e-v ) TO roads.
      ASSIGN adj[ e-u + 1 ] TO FIELD-SYMBOL(<left>).
      ASSIGN adj[ e-v + 1 ] TO FIELD-SYMBOL(<right>).
      APPEND VALUE #( to = e-v weight = w id = id ) TO <left>-values.
      APPEND VALUE #( to = e-u weight = w id = id ) TO <right>-values.
    ENDLOOP.
    LOOP AT adj ASSIGNING FIELD-SYMBOL(<a>). SORT <a>-values BY to. ENDLOOP.
    centrality = zcl_types=>fs( n ). traffic = zcl_types=>fs( lines( roads ) ).
  ENDMETHOD.
  METHOD weight.
    result = zcl_types=>inf.
    LOOP AT adj[ u + 1 ]-values INTO DATA(e) WHERE to = v. result = e-weight. RETURN. ENDLOOP.
  ENDMETHOD.
  METHOD distance.
    result = distances[ u + 1 ]-values[ v + 1 ].
  ENDMETHOD.
  METHOD dijkstra.
    result-distance = zcl_types=>fs( count = n value = zcl_types=>inf ).
    result-first = zcl_types=>is( count = n value = -1 ). result-parent = result-first.
    DATA(heap) = NEW zcl_heap( ).
    result-distance[ source + 1 ] = 0. heap->push( node = source priority = 0 ).
    WHILE heap->items IS NOT INITIAL.
      DATA(item) = heap->pop( ). DATA(u) = item-node.
      IF item-cost <> result-distance[ u + 1 ]. CONTINUE. ENDIF.
      APPEND u TO result-order.
      IF u = goal. EXIT. ENDIF.
      LOOP AT adj[ u + 1 ]-values INTO DATA(e).
        IF line_exists( blocked[ table_line = e-id ] ). CONTINUE. ENDIF.
        DATA(next) = item-cost + e-weight.
        IF next >= result-distance[ e-to + 1 ]. CONTINUE. ENDIF.
        result-distance[ e-to + 1 ] = next. result-parent[ e-to + 1 ] = u.
        result-first[ e-to + 1 ] = COND #( WHEN u = source THEN e-to ELSE result-first[ u + 1 ] ).
        heap->push( node = e-to priority = next ).
      ENDLOOP.
    ENDWHILE.
  ENDMETHOD.
  METHOD prepare.
    CLEAR distances. centrality = zcl_types=>fs( n ). traffic = zcl_types=>fs( lines( roads ) ).
    DATA(stride) = nmax( val1 = 1 val2 = n DIV 24 ).
    DO n TIMES.
      DATA(root) = sy-index - 1. DATA(tree) = dijkstra( root ).
      APPEND VALUE #( values = tree-distance ) TO distances.
      IF root MOD stride <> 0. CONTINUE. ENDIF.
      DATA(sizes) = zcl_types=>fs( count = n value = 1 ).
      DATA(idx) = lines( tree-order ).
      WHILE idx > 1.
        DATA(u) = tree-order[ idx ]. DATA(p) = tree-parent[ u + 1 ]. idx = idx - 1.
        IF p < 0. CONTINUE. ENDIF.
        sizes[ p + 1 ] = sizes[ p + 1 ] + sizes[ u + 1 ].
        centrality[ u + 1 ] = centrality[ u + 1 ] + sizes[ u + 1 ] - 1.
        LOOP AT adj[ u + 1 ]-values INTO DATA(e) WHERE to = p.
          traffic[ e-id + 1 ] = traffic[ e-id + 1 ] + sizes[ u + 1 ]. EXIT.
        ENDLOOP.
      ENDWHILE.
    ENDDO.
    DATA(max_node) = CONV f( 1 ). DATA(max_edge) = CONV f( 1 ).
    LOOP AT centrality INTO DATA(c). max_node = nmax( val1 = max_node val2 = c ). ENDLOOP.
    LOOP AT traffic INTO DATA(t). max_edge = nmax( val1 = max_edge val2 = t ). ENDLOOP.
    " Typed indexing avoids the pinned runtime's numeric FieldSymbol string conversion.
    DO lines( centrality ) TIMES. idx = sy-index. centrality[ idx ] = centrality[ idx ] / max_node. ENDDO.
    DO lines( traffic ) TIMES. idx = sy-index. traffic[ idx ] = traffic[ idx ] / max_edge. ENDDO.
    landmarks = VALUE #( ( 0 ) ).
    DATA(nearest) = zcl_types=>fs( count = n value = zcl_types=>inf ).
    WHILE lines( landmarks ) < nmin( val1 = 8 val2 = n ).
      DATA(last) = landmarks[ lines( landmarks ) ]. DATA(farthest) = 0.
      DO n TIMES.
        DATA(node) = sy-index - 1.
        nearest[ node + 1 ] = nmin( val1 = nearest[ node + 1 ] val2 = distance( u = last v = node ) ).
        IF nearest[ node + 1 ] > nearest[ farthest + 1 ]. farthest = node. ENDIF.
      ENDDO.
      IF line_exists( landmarks[ table_line = farthest ] ). EXIT. ENDIF.
      APPEND farthest TO landmarks.
    ENDWHILE.
  ENDMETHOD.
  METHOD lower_bound.
    LOOP AT landmarks INTO DATA(l).
      DATA(a) = distance( u = l v = u ). DATA(b) = distance( u = l v = goal ).
      IF a <> zcl_types=>inf AND b <> zcl_types=>inf. result = nmax( val1 = result val2 = abs( a - b ) ). ENDIF.
    ENDLOOP.
  ENDMETHOD.
  METHOD astar.
    result-first = -1. result-complete = abap_true.
    IF source = goal. RETURN. ENDIF.
    result-complete = abap_false.
    DATA(dist) = zcl_types=>fs( count = n value = zcl_types=>inf ).
    DATA(first) = zcl_types=>is( count = n value = -1 ). DATA(heap) = NEW zcl_heap( ).
    dist[ source + 1 ] = 0. heap->push( node = source priority = lower_bound( u = source goal = goal ) cost = 0 ).
    DATA(frontier) = source. DATA(frontier_bound) = zcl_types=>inf.
    DATA(max_expansions) = COND i( WHEN limit = -1 THEN n ELSE limit ).
    WHILE heap->items IS NOT INITIAL AND result-expansions < max_expansions.
      DATA(item) = heap->pop( ). DATA(u) = item-node.
      IF item-cost <> dist[ u + 1 ]. CONTINUE. ENDIF.
      result-expansions = result-expansions + 1.
      IF u = goal. result-first = first[ u + 1 ]. result-cost = item-cost. result-complete = abap_true. RETURN. ENDIF.
      DATA(bound) = lower_bound( u = u goal = goal ).
      IF u <> source AND bound < frontier_bound. frontier = u. frontier_bound = bound. ENDIF.
      LOOP AT adj[ u + 1 ]-values INTO DATA(e).
        IF u = source AND legal IS SUPPLIED AND NOT line_exists( legal[ table_line = e-to ] ). CONTINUE. ENDIF.
        DATA(extra) = CONV f( 0 ).
        IF penalty IS NOT INITIAL. extra = penalty[ u + 1 ]-values[ e-to + 1 ]. ENDIF.
        ASSERT extra >= 0 AND extra <> zcl_types=>inf.
        DATA(next) = item-cost + e-weight + extra.
        IF next >= dist[ e-to + 1 ]. CONTINUE. ENDIF.
        dist[ e-to + 1 ] = next. first[ e-to + 1 ] = COND #( WHEN u = source THEN e-to ELSE first[ u + 1 ] ).
        heap->push( node = e-to priority = next + lower_bound( u = e-to goal = goal ) cost = next ).
      ENDLOOP.
    ENDWHILE.
    result-first = first[ frontier + 1 ]. result-cost = dist[ frontier + 1 ] + lower_bound( u = frontier goal = goal ).
  ENDMETHOD.
ENDCLASS.
